import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  console.log("Checking Environment Variables:");
  console.log("- GOOGLE_MAPS_API_KEY:", process.env.GOOGLE_MAPS_API_KEY ? "PRESENT" : "MISSING");

  // --- API ROUTES (Server-side keys only) ---

  // Google Maps Geocoding Proxy
  app.get("/api/geo/address", async (req, res) => {
    try {
      const { lat, lng } = req.query;
      const apiKey = process.env.GOOGLE_MAPS_API_KEY;
      
      if (!apiKey) {
        console.warn("GOOGLE_MAPS_API_KEY is missing from environment variables.");
        return res.json({ 
          status: "MISSING_KEY", 
          error: "Google Maps API key is not configured. Please add GOOGLE_MAPS_API_KEY to your platform settings." 
        });
      }

      const response = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`);
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Geocoding Proxy Error:", error);
      res.status(500).json({ status: "ERROR", error: "Failed to fetch address via proxy" });
    }
  });

  // --- VITE MIDDLEWARE ---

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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
