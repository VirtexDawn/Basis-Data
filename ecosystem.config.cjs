module.exports = {
    apps: [
        {
        name: "1-perpus-php",
        cwd: "./perpus-php",
        script: "php",
        args: "-S localhost:8000",
        shell: true
        },
        {
        name: "2-perpus-flask",
        cwd: "./perpus-flask",
        script: "uv",
        args: "run app.py",
        shell: true
        },
        {
        name: "3-perpus-node",
        cwd: "./perpus-js",
        script: "pnpm",
        args: "start",
        shell: true
        }
    ]
};
