# Coin stop motion

Printable sheets for practicing stop motion animation with a coin. Each sheet
has numbered circles. Put the coin on circle 1, take a photo, move it to
circle 2, take a photo, and so on. The circles are spaced so that the coin
speeds up and slows down when the photos play as a film.

Live at https://johnswanson.github.io/stop-motion/. A push to `main` updates it.

To run it locally, open `index.html` in a browser. No server or internet connection is needed.

1. Choose a motion and a coin.
2. Print at 100% ("actual size"). The coin should fit the dashed test circle in
   the top right corner, and the ruler line should measure 5 cm.
3. Tape the sheet down and fix the camera in place above it.
4. Take one photo per number, then play them at the chosen preview speed.

"Draw your own" prints the scene with only the first circle, for working out
the spacing by hand.

## Adding a motion

Write a builder in `motions.js` and add it to `MOTIONS`. A builder returns the
scene as SVG and a list of coins, in millimeters. Each coin has its circle
positions (`spots`) and an `order`: which circle it is on in each photo. A
circle that repeats in the order is a pause. `node --test` checks that every
motion fits the page with every coin and paper size, and that two coins never
overlap.
