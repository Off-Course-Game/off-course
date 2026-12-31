import dns from "node:dns";

// Use Google DNS only for this test process.
dns.setServers(["8.8.8.8"]);