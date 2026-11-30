# Measuring the distance to a star

## hook

Nobody has ever stretched a tape measure to a star.
Astronomers find the distance by looking at the star twice, six months apart, from opposite sides of Earth's orbit.
The Sun, the Earth and the star form a long thin triangle, and one fact about triangles turns two measurements into a distance.
That fact is 2,300 years old: the three angles of a triangle add up to a straight line.

## beat: sky

Earth circles the Sun, and one nearby star sits in front of the far background.

The distant stars are so far away that they act like a fixed backdrop.
The nearby star is the one we want to measure.

## beat: shift

Ride along on Earth, and the nearby star slides against the backdrop.

Hold a finger in front of your face and close one eye, then the other: the finger jumps against the wall behind it.
Earth in January and Earth in July are the two eyes.
The closer the star, the bigger the jump.
This apparent shift is called parallax.

## beat: triangle

Join the Sun, the Earth and the star: a triangle with three angles.

The angle at the Sun and the angle at the Earth can be measured from here.
The angle at the star is the one nobody can visit to measure.
If the three angles always add up to the same total, the third angle comes for free.

## beat: tear

Tear off the three corners and lay them side by side: they make a straight line.

Slide the three angle wedges to one point, edge against edge.
Together they open exactly as wide as a straight line, which is 180 degrees.
Not roughly: exactly, with no gap and no overlap.

## beat: far

Push the star a hundred times farther, then ten thousand times.

The angle at the star shrinks to a sliver.
The other two angles open up to take the space it leaves.
The three wedges still make a perfectly straight line.
That sliver is what astronomers measure, and for real stars it is far smaller than a degree.

## claim

For every flat triangle, the three angles add up to exactly 180 degrees, a straight angle.

## assumptions

- The triangle is flat: it lives in ordinary Euclidean space, where the usual rules of distance hold. On a curved surface such as a globe, the claim is false.
- Any three points count as a triangle here, as long as at least two of them are different. Even three points on one line fit the claim, with angles 0, 0 and 180 degrees.
- The triangle can sit in any number of dimensions; three points always lie in one flat plane.
- Space between us and nearby stars is treated as flat. That is an extremely good approximation, and it is a statement about physics that Lean does not check.

## break-it

Drag the corners anywhere you like and try to make the angles add up to more or less than 180 degrees.
Try a needle-thin triangle, or a nearly flat one.

## honesty

You tried some triangles.
There are infinitely many, in every size and shape.
Lean checks all of them at once.

## handoff

Tearing the corners is a picture, not a proof.
The Lean proof writes each side as an arrow, and shows that the angle between two arrows splits into the two angles each makes with their sum.

## resources

- [Stellar parallax](https://en.wikipedia.org/wiki/Stellar_parallax): how the method works and how small the angles are.
- [Sum of angles of a triangle](https://en.wikipedia.org/wiki/Sum_of_angles_of_a_triangle): the flat case, and what changes on curved surfaces.
