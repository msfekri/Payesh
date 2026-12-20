let a = {};
a.a = a;
try {
  JSON.stringify(a);
} catch (e) {
  console.log(e.name, e.message);
}
