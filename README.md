# Prince Interest Calculator

Extract the archive and open index.html. For a static host (including GitHub Pages),
publish index.html, script.js, style.css and fasli-data.js together in the same folder.
No backend, API key or build step is needed. The original Tailwind, font and icon
stylesheets load from CDNs; the calendar data is included in the package.

Select Date Range → enter the English From date (or select the Fasli fields).
The end date defaults to today in India time. Turn on Edit to pick a different end date.
Same-day multiple tithis stay visible; a tithi that spans two Gregorian dates shows
each date separately in the Fasli picker. Data outside the included range is not guessed.

The result separates Gregorian calendar duration and elapsed days from the interest
duration based on 30-day months and 360-day billing years. Simple interest and annual
capitalization of monthly-rate interest use the original calculator's formulas.
Manual duration entries are separate and do not create a date range.
