window.addEventListener('error', function(event) {
  console.error('GLOBAL ERROR CAUGHT: ', event.error && event.error.stack);
  document.body.innerHTML += '<pre style="position:fixed;top:0;left:0;z-index:9999;background:red;color:white;padding:20px;font-size:12px;max-height:100vh;overflow:auto;white-space:pre-wrap;">' + (event.error ? event.error.stack : event.message) + '</pre>';
});
window.addEventListener('unhandledrejection', function(event) {
  document.body.innerHTML += '<pre style="position:fixed;top:0;left:0;z-index:9999;background:red;color:white;padding:20px;font-size:12px;max-height:100vh;overflow:auto;white-space:pre-wrap;">Unhandled Promise Rejection: ' + (event.reason && event.reason.stack ? event.reason.stack : event.reason) + '</pre>';
});
