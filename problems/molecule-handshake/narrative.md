# Every bond has two ends

## hook

A molecule is atoms held together by bonds.
Count the bonds touching each atom, and call an atom "odd" if its count is odd.
Chemists can draw millions of different molecules, yet no molecule has ever had exactly one odd atom, or exactly three.
The reason has nothing to do with chemistry and everything to do with counting.

## beat: build

Here is methanol: one carbon, one oxygen and four hydrogens.

Carbon sits in the middle with four bonds.
Oxygen has two bonds: one to carbon and one to a hydrogen.
Each hydrogen has exactly one bond.

## beat: count

Count the bond ends at each atom and mark the odd ones.

Carbon counts 4 and oxygen counts 2, so both are even.
Each of the four hydrogens counts 1, so each is odd and gets a ring.
That is four odd atoms: an even number of them.

## beat: snip

Cut every bond in the middle: each bond leaves exactly two ends.

A bond always joins two atoms, so cutting it gives one half to each.
Methanol has 5 bonds, so there are 10 bond ends in total.
However many bonds a molecule has, the number of bond ends is double that, so it is always even.
A double bond is simply two bonds between the same pair of atoms, and it leaves four ends.

## beat: pair

The odd atoms can always be paired off, with none left over.

Add up the counts at every atom and you get the total number of bond ends, which is even.
The even atoms contribute an even amount.
So the odd atoms together must also contribute an even amount.
A pile of odd numbers adds up to an even number only when there is an even number of them.

## beat: many

Twenty different molecules, and every one has an even number of odd atoms.

Water has two, ammonia has four, carbon dioxide has none.
Big or small, rings or chains, single or double bonds: the count of odd atoms is 0, 2, 4, 6 and so on.
It is never 1, 3 or 5.

## claim

In every molecule, the number of atoms with an odd bond count is even, where a double bond counts twice and a triple bond three times.

## assumptions

- A molecule here is any finite set of atoms joined by any finite set of bonds; it does not have to obey real chemistry.
- Every bond joins two different atoms; no bond joins an atom to itself.
- A double bond is counted as two bonds between the same pair of atoms, and a triple bond as three.
- Zero counts as even, so a molecule with no odd atoms fits the claim.

## break-it

Build a molecule with exactly one odd atom.
Use any atoms and any bonds you like, including atoms that do not exist in nature.

## honesty

You built a handful of molecules.
The claim is about every molecule that could ever be drawn, including ones too large to fit on any screen.
Lean checks all of them at once.

## handoff

Watch what happens each time you add a bond: the number of odd atoms changes by 2 or does not change at all.
The Lean proof makes that precise by counting bond ends in two different ways.

## resources

- [Handshaking lemma](https://en.wikipedia.org/wiki/Handshaking_lemma): the theorem, its history and where else it shows up.
- [Valence](https://en.wikipedia.org/wiki/Valence_(chemistry)): how many bonds real atoms form.
