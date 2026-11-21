"use strict";
/* ---- theme: the pre-paint script at the top of <body> sets data-theme/data-mode
   before anything renders; the functions (applyTheme, setTheme, …) live with the
   Bench code near WIRE UP. Kept in plain localStorage (NOT the encrypted data file)
   so it works on the lock screen and never sits behind the master password. ---- */
