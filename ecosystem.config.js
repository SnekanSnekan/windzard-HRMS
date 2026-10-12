module.exports = {
    apps: [
      {
        name: "hrms.windzardtechnologies.in",
        script: "npm",
        args: "start",
        env: {
          NODE_ENV: "production",
          PORT: 3003, // Set the port to 3001
        },
        autorestart: true,
        restart_delay: 1000,
      },
    ],
  };
  
  