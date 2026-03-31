import express from "express";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import cors from "cors";

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });
const PORT = 3000;

// Database setup
const db = new Database("orders.db");
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL,
    carrier TEXT NOT NULL,
    is_duplicate BOOLEAN NOT NULL,
    timestamp DATETIME DEFAULT (datetime('now'))
  )
`);

// In-memory cache for fast duplicate check (today's orders in Vietnam time)
const todayOrders = new Set<string>();
const loadTodayOrders = () => {
  const rows = db.prepare("SELECT order_code FROM orders WHERE date(timestamp, '+7 hours') = date('now', '+7 hours')").all() as { order_code: string }[];
  rows.forEach(row => todayOrders.add(row.order_code));
};
loadTodayOrders();

app.use(cors());
app.use(express.json());

// Carrier detection logic
const detectCarrier = (code: string) => {
  if (code.startsWith("8")) return "J&T";
  if (code.startsWith("SPX")) return "Shopee Express";
  if (code.startsWith("G")) return "GHN";
  if (code.startsWith("VTP")) return "Viettel Post";
  return "UNKNOWN";
};

// API Routes
app.get("/api/stats", (req, res) => {
  const { startDate, endDate } = req.query;
  
  // Default to current date in Vietnam (UTC+7) if no dates provided
  const today = new Date(new Date().getTime() + 7 * 60 * 60 * 1000).toISOString().split('T')[0];
  const start = (startDate as string) || today;
  const end = (endDate as string) || start;

  const stats = db.prepare(`
    SELECT 
      COUNT(*) as total,
      COALESCE(SUM(CASE WHEN is_duplicate = 0 THEN 1 ELSE 0 END), 0) as unique_count,
      COALESCE(SUM(CASE WHEN is_duplicate = 1 THEN 1 ELSE 0 END), 0) as duplicate_count,
      COALESCE(SUM(CASE WHEN carrier = 'J&T' THEN 1 ELSE 0 END), 0) as jt_count,
      COALESCE(SUM(CASE WHEN carrier = 'Shopee Express' THEN 1 ELSE 0 END), 0) as spx_count,
      COALESCE(SUM(CASE WHEN carrier = 'GHN' THEN 1 ELSE 0 END), 0) as ghn_count,
      COALESCE(SUM(CASE WHEN carrier = 'Viettel Post' THEN 1 ELSE 0 END), 0) as vtp_count,
      COALESCE(SUM(CASE WHEN carrier = 'UNKNOWN' OR carrier = 'Unknown' THEN 1 ELSE 0 END), 0) as unknown_count
    FROM orders 
    WHERE date(timestamp, '+7 hours') BETWEEN ? AND ? AND is_duplicate = 0
  `).get(start, end) as any;

  // Hourly stats for bar chart (Vietnam time)
  // If it's a range, this aggregates by hour across all days in the range
  const hourly = db.prepare(`
    SELECT 
      strftime('%H', timestamp, '+7 hours') as hour,
      COUNT(*) as count
    FROM orders
    WHERE date(timestamp, '+7 hours') BETWEEN ? AND ? AND is_duplicate = 0
    GROUP BY hour
    ORDER BY hour ASC
  `).all(start, end);

  res.json({ ...stats, hourly });
});

app.get("/api/orders", (req, res) => {
  const { date, startDate, endDate, carrier } = req.query;
  
  let query = `SELECT id, order_code, carrier, is_duplicate, datetime(timestamp, '+7 hours') as timestamp FROM orders`;
  let params: any[] = [];
  let conditions: string[] = [];

  if (date) {
    conditions.push(`date(timestamp, '+7 hours') = ?`);
    params.push(date);
  } else if (startDate && endDate) {
    conditions.push(`date(timestamp, '+7 hours') BETWEEN ? AND ?`);
    params.push(startDate, endDate);
  }

  if (carrier) {
    conditions.push(`carrier = ?`);
    params.push(carrier);
  }

  if (conditions.length > 0) {
    query += ` WHERE ` + conditions.join(" AND ");
  }

  query += ` ORDER BY timestamp DESC`;

  if (!date && !startDate && !endDate && !carrier) {
    query += ` LIMIT 100`;
  }

  const orders = db.prepare(query).all(...params);
  res.json(orders);
});

app.get("/api/dates", (req, res) => {
  const dates = db.prepare("SELECT DISTINCT date(timestamp, '+7 hours') as date FROM orders ORDER BY date DESC").all();
  res.json(dates);
});

app.get("/api/search", (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);
  
  const orders = db.prepare(`
    SELECT id, order_code, carrier, is_duplicate, datetime(timestamp, '+7 hours') as timestamp 
    FROM orders 
    WHERE order_code LIKE ? 
    ORDER BY timestamp DESC 
    LIMIT 100
  `).all(`%${q}%`);
  res.json(orders);
});

app.post("/api/scan", (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: "No code provided" });

  const isDuplicate = todayOrders.has(code);
  const carrier = detectCarrier(code);
  
  const stmt = db.prepare("INSERT INTO orders (order_code, carrier, is_duplicate) VALUES (?, ?, ?)");
  const result = stmt.run(code, carrier, isDuplicate ? 1 : 0);
  
  if (!isDuplicate) {
    todayOrders.add(code);
  }

  const order = db.prepare(`
    SELECT id, order_code, carrier, is_duplicate, datetime(timestamp, '+7 hours') as timestamp 
    FROM orders 
    WHERE id = ?
  `).get(result.lastInsertRowid) as any;

  // Broadcast to all connected clients
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({ type: "NEW_SCAN", data: order }));
    }
  });

  res.json(order);
});

app.delete("/api/orders/:id", (req, res) => {
  const { id } = req.params;
  
  // Get the order before deleting it to update the cache and broadcast
  const order = db.prepare("SELECT order_code, timestamp FROM orders WHERE id = ?").get(id) as any;
  
  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }

  const stmt = db.prepare("DELETE FROM orders WHERE id = ?");
  const result = stmt.run(id);
  
  if (result.changes > 0) {
    // If it was a today's order, remove from cache
    const today = new Date(new Date().getTime() + 7 * 60 * 60 * 1000).toISOString().split('T')[0];
    const orderDate = new Date(new Date(order.timestamp).getTime() + 7 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    if (orderDate === today) {
      todayOrders.delete(order.order_code);
    }

    // Broadcast the deletion to all clients
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: "DELETE_SCAN", data: { id: parseInt(id) } }));
      }
    });

    res.json({ success: true });
  } else {
    res.status(404).json({ error: "Order not found" });
  }
});

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
