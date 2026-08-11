module.exports = {
  apps: [
    {
      name: "itaqui",
      cwd: "/var/www/itaqui.strategypartners.com.br/cockpit-itaqui",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3010 -H 127.0.0.1",
      env: {
        NODE_ENV: "production",
        PORT: "3010",
        HOSTNAME: "127.0.0.1",
      },
      max_memory_restart: "512M",
      time: true,
    },
  ],
};
