const jalaali = require('jalaali-js');
try {
  console.log(jalaali.toJalaali(NaN, NaN, NaN));
} catch (e) {
  console.log("Error:", e.message);
}
