# Galileo's falling ball

## hook

Around 1600, Galileo timed balls rolling down a ramp and noticed something strange.
In the first tick of his clock the ball covered one unit of distance, in the second tick three, in the third five, in the fourth seven.
Add those up and the totals are 1, 4, 9, 16: the square numbers.
Why would adding odd numbers always land exactly on a square?

## beat: drop

A ball falls, and a flash freezes it at every tick of the clock.

The ball starts at rest and speeds up steadily.
Each flash leaves a ghost behind, so you can see where the ball was at tick 1, tick 2, tick 3 and tick 4.
The ghosts are not evenly spaced: the ball covers more ground in every tick than in the one before.

## beat: gaps

Measure the gaps between the ghosts: 1, 3, 5, 7.

The first gap is one unit long.
The next is three units, then five, then seven.
These are the odd numbers, in order, with none skipped.
The total distance fallen after each tick is 1, then 1 + 3 = 4, then 4 + 5 = 9, then 9 + 7 = 16.

## beat: lift

Lift each gap off the ruler and turn it into a row of blocks.

A gap of one unit becomes one block.
A gap of three units becomes three blocks, then five, then seven.
Nothing has been added or removed: the blocks are the distances, just in a form you can move around.

## beat: bend

Bend each row into an L shape, and the L shapes nest into a square.

Take the row of three blocks and fold it around the single block: you get a 2 by 2 square.
Fold the row of five around that: a 3 by 3 square.
Fold the row of seven around that: a 4 by 4 square.
Each L has one corner block and two arms of equal length, which is why its block count is always odd.
Each L fits the square before it exactly, with no hole and nothing sticking out.

## beat: claim

Keep going: every new L makes the next square, for as long as you like.

To grow a square from side n to side n + 1 you need n blocks along one edge, n blocks along the other, and one for the corner.
That is 2n + 1 blocks, which is exactly the next odd number.
So the pattern cannot break at step 5, or step 500, or anywhere else.

## claim

For every whole number n, adding the first n odd numbers (1 + 3 + 5 + ...) gives exactly n times n.

## assumptions

- n is any whole number: 0, 1, 2, 3 and so on, with no upper limit.
- "The first n odd numbers" means 1, 3, 5, ... up to 2n - 1; for n = 0 the sum is empty and equals 0.
- The physics is an idealisation: constant acceleration and no air resistance. Lean checks the number fact, not the physics.

## break-it

Pick any n and build the square from L shapes.
Try to make an L that leaves a hole or pokes out past the edge.

## honesty

You tried some values of n.
Lean checks all of them at once, including the ones nobody will ever try.

## handoff

We looked at squares up to side 50.
The Lean proof works by induction: start from nothing, show that adding one L always turns a square into the next square, and conclude it holds for every n.

## resources

- [Two New Sciences, the day Galileo states the law of fall](https://galileoandeinstein.phys.virginia.edu/tns_draft/tns_153to160.html): the original text, in English, where distances are said to go as the odd numbers.
- [Two New Sciences](https://en.wikipedia.org/wiki/Two_New_Sciences): background on the book and the inclined-plane experiments.
- [Square number](https://en.wikipedia.org/wiki/Square_number): the L-shaped layers and other ways to see why odd numbers add up to squares.
- [Museo Galileo](https://museogalileo.it/en/): the museum that keeps a bell-and-ramp apparatus like the one in the game.
