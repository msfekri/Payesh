const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf-8');

const injection = `    <meta name="theme-color" content="#4F46E5" />
    <link rel="apple-touch-icon" href="/icon.svg" />`;

html = html.replace('<title>', injection + '\n    <title>');
fs.writeFileSync('index.html', html);
