# The crowded genetic code

## hook

Your cells read DNA three letters at a time.
With four letters to choose from there are 64 possible three-letter words, called codons.
But the cell only needs 21 meanings: 20 amino acids and one "stop" signal.
So some meanings must share several codons, and simple counting says exactly how crowded it has to get.

## beat: words

Four letters, three positions: 64 different codons.

The letters are A, C, G and U.
There are 4 choices for the first letter, 4 for the second and 4 for the third.
That makes 4 times 4 times 4 = 64 codons, which stack neatly into a 4 by 4 by 4 cube.

## beat: meanings

Every codon needs a meaning, and there are only 21 to go around.

Twenty of the bins are the amino acids that proteins are built from.
The last bin is "stop", the signal that a protein is finished.
Every one of the 64 codons has to go into one of these 21 bins.

## beat: fill

In the real genetic code, some bins end up very full.

Leucine, serine and arginine each get six codons.
Stop gets three.
Methionine and tryptophan get just one each.
Life did not spread the codons evenly.

## beat: alien

Imagine a different form of life with a completely different code.

Scatter the codons and deal them into the bins any way you like.
Try again, and again.
Every time, at least one bin ends up holding four or more.
Is that luck, or is it forced?

## beat: why

Put a lid on every bin at three codons, and count the space.

With a lid at three, 21 bins hold at most 21 times 3 = 63 codons.
There are 64 codons.
The 64th has nowhere to go, so the lids cannot all stay shut: some bin must take a fourth codon.

## claim

However you assign 64 codons to 21 meanings, at least one meaning gets 4 or more codons.

## assumptions

- Every codon gets exactly one meaning; no codon is left out and none has two meanings.
- A codon is any three-letter word over four letters, so there are exactly 64.
- There are exactly 21 meanings (20 amino acids plus stop).
- The claim covers every possible assignment, not just the real genetic code. Some meanings may get no codons at all.

## break-it

Drag the codons into the bins and try to keep every bin at three or fewer.
You win if all 64 are placed and no bin holds four.

## honesty

You tried a few assignments.
There are more possible assignments than atoms in the observable universe, so nobody can try them all.
Lean checks every one of them at once.

## handoff

The Lean proof does not test assignments one by one.
It argues by contradiction: if every bin held at most 3, the total would be at most 63, but the total is 64.

## resources

- [The Genetic Codes, NCBI](https://www.ncbi.nlm.nih.gov/Taxonomy/Utils/wprintgc.cgi): the reference tables of which codon means which amino acid.
- [Genetic code](https://en.wikipedia.org/wiki/Genetic_code): how codons are read and why the code is redundant.
- [Pigeonhole principle](https://en.wikipedia.org/wiki/Pigeonhole_principle): the counting idea behind the claim, with more examples.
