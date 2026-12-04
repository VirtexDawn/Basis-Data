const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const database = {
  DB_HOST: process.env.DB_HOST || "host.docker.internal",
  DB_PORT: process.env.DB_PORT || "3306",
  DB_USER: process.env.DB_USER || "root",
  DB_PASSWORD: process.env.DB_PASSWORD || "",
  DB_NAME: process.env.DB_NAME || "db_perpustakaan",
};

module.exports = {
  apps: [
    {
      name: "1-perpus-php",
      cwd: path.join(__dirname, "perpus-php"),
      script: "php",
      args: "-S 0.0.0.0:8000 -t public",
      shell: true,
      env: { ...database, PORT: "8000" },
    },
    {
      name: "2-perpus-flask",
      cwd: path.join(__dirname, "perpus-flask"),
      script: "uv",
      args: "run python app.py",
      shell: true,
      env: { ...database, HOST: "0.0.0.0", PORT: "5000" },
    },
    {
      name: "3-perpus-node",
      cwd: path.join(__dirname, "perpus-js"),
      script: "server.js",
      interpreter: "node",
      env: { ...database, HOST: "0.0.0.0", PORT: "3000" },
    },
  ],
};
