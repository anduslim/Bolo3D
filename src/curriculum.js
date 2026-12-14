/* Learning journeys: subjects → topics → activities, each topic ending in a challenge that earns a badge */
const L5 = ['a', 'b', 'c', 'd', 'e'], L10 = ['f', 'g', 'h', 'i', 'j'];
const AZ = 'abcdefghijklmnopqrstuvwxyz'.split(''), AM = AZ.slice(0, 13), NZ = AZ.slice(13);
export const LEVELS = [
  { k: 'e', name: 'Easy', scene: 'meadow', col: '#3dbe6a', dark: '#23894a', reward: 'outfit' },
  { k: 'm', name: 'Medium', scene: 'forest', col: '#1f8a5b', dark: '#13603e', reward: 'outfit' },
  { k: 'h', name: 'Hard', scene: 'desert', col: '#e8933a', dark: '#b0631a', reward: 'evolve' }];
const zh4a = ['日', '月', '山', '火'], zh4b = ['水', '木', '鱼', '鸟'];
export const SUBJECTS = [
  { id: 'ma', name: 'Maths', col: '#f2a900', dark: '#b87d00', icon: 'num', blurb: 'Numbers to 1000, adding, taking away, shapes and patterns', topics: [
    { id: 'ma1', name: 'Numbers to 1000', goal: 'Easy: 1 to 10. Medium: 11 to 100. Hard: 100 to 1000', icon: 'num110', levels: [
      // easy: counting things, popping, feeding, hopping and writing 1 to 10
      { goal: 'Numbers 1 to 10', acts: [
        { t: 'Count the apples', s: 'count', rounds: 3, icon: 'apple', opt: { plan: [2, 4, 3] } },
        { t: 'Number balloons', s: 'spot', rounds: 4, icon: 'balloon', opt: { range: [1, 5] } },
        { t: 'Feed Bolo', s: 'feed', rounds: 2, icon: 'strawberry', opt: { plan: [3, 5] } },
        { t: 'Write 1, 2 and 3', s: 'brush', rounds: 3, icon: 'pennum', opt: { latin: true, chars: ['1', '2', '3'] } },
        { t: 'Write 4 and 5', s: 'brush', rounds: 2, icon: 'pennum', opt: { latin: true, chars: ['4', '5'] } },
        { t: 'Count to ten', s: 'count', rounds: 3, icon: 'apple', opt: { plan: [6, 8, 10] } },
        { t: 'Balloons 6 to 10', s: 'spot', rounds: 4, icon: 'balloon', opt: { range: [6, 10] } },
        { t: 'Stepping stones', s: 'steps', rounds: 2, icon: 'stones', opt: { range: [1, 10] } },
        { t: 'Write 6, 7 and 8', s: 'brush', rounds: 3, icon: 'pennum', opt: { latin: true, chars: ['6', '7', '8'] } },
        { t: 'Write 9 and 10', s: 'brush', rounds: 2, icon: 'pennum', opt: { latin: true, chars: ['9', '10'] } }],
        ch: { kinds: ['count', 'spot', 'next'], opt: { range: [1, 10] } } },
      // medium: new games for 11 to 100: the number train, boxes of ten and bigger or smaller
      { goal: 'Numbers 11 to 100', acts: [
        { t: 'Number train 11 to 20', s: 'train', rounds: 3, icon: 'num', opt: { plan: [[11, 1, 2], [13, 1, 3], [16, 1, 1]] } },
        { t: 'Boxes of ten', s: 'tens', rounds: 3, icon: 'tens', opt: { plan: [[1, 2], [1, 5], [2, 0]] } },
        { t: 'Count in tens', s: 'train', rounds: 3, icon: 'num', opt: { plan: [[10, 10, 2], [30, 10, 3], [60, 10, 1]] } },
        { t: 'Tens and ones', s: 'tens', rounds: 3, icon: 'tens', opt: { plan: [[2, 4], [3, 7], [5, 2]] } },
        { t: 'Which is bigger?', s: 'bigger', rounds: 3, icon: 'size', opt: { plan: [[19, 15], [23, 32], [70, 47]] } },
        { t: 'Number train to 100', s: 'train', rounds: 3, icon: 'num', opt: { plan: [[34, 1, 2], [57, 1, 3], [95, 1, 4]] } },
        { t: 'Big counting to 100', s: 'tens', rounds: 3, icon: 'tens', opt: { plan: [[6, 8], [9, 5], [10, 0]] } },
        { t: 'Bigger or smaller', s: 'bigger', rounds: 4, icon: 'size', opt: { ask: 'mixed', plan: [[45, 54], [88, 81], [29, 92, 60], [100, 99]] } }],
        ch: { kinds: ['spot', 'next'], rounds: 6, opt: { range: [11, 100] } } },
      // hard: hundreds to 1000
      { goal: 'Numbers 100 to 1000', acts: [
        { t: 'Count in hundreds', s: 'steps', rounds: 1, icon: 'stones', opt: { seqs: [[100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]] } },
        { t: 'Hundreds train', s: 'train', rounds: 3, icon: 'num', opt: { plan: [[100, 100, 2], [400, 100, 3], [600, 100, 4]] } },
        { t: 'Big balloons', s: 'spot', rounds: 4, icon: 'balloon', opt: { range: [100, 1000], step: 100 } },
        { t: 'Count on in tens', s: 'train', rounds: 3, icon: 'num', opt: { plan: [[120, 10, 2], [350, 10, 3], [960, 10, 4]] } },
        { t: 'Which is bigger?', s: 'bigger', rounds: 3, icon: 'size', opt: { plan: [[300, 500], [640, 460], [909, 990]] } },
        { t: 'Count on in ones', s: 'train', rounds: 3, icon: 'num', opt: { plan: [[101, 1, 2], [246, 1, 3], [996, 1, 4]] } },
        { t: 'Biggest or smallest', s: 'bigger', rounds: 3, icon: 'size', opt: { ask: 'mixed', plan: [[250, 520, 205], [813, 381, 831], [1000, 100, 999]] } }],
        ch: { kinds: ['spot', 'next'], rounds: 6, opt: { range: [100, 1000], step: 10 } } }] },
    { id: 'ma2', name: 'Adding', goal: 'Put two groups together and count them all', icon: 'add', levels: [
      { goal: 'Adding to 5', acts: [
        { t: 'Apple adding', s: 'add', rounds: 3, icon: 'add', opt: { plan: [[1, 1], [2, 1], [1, 2]] } },
        { t: 'More adding', s: 'add', rounds: 3, icon: 'add', opt: { plan: [[2, 2], [3, 1], [2, 3]] } },
        { t: 'Count the apples', s: 'count', rounds: 2, icon: 'apple', opt: { plan: [4, 5] } }],
        ch: { kinds: ['add'], rounds: 4, opt: { max: 5 } } },
      { goal: 'Adding to 8', acts: [
        { t: 'Apple adding', s: 'add', rounds: 3, icon: 'add', opt: { plan: [[3, 3], [4, 2], [5, 1]] } },
        { t: 'More adding', s: 'add', rounds: 3, icon: 'add', opt: { plan: [[4, 3], [5, 2], [3, 5]] } },
        { t: 'Big adding', s: 'add', rounds: 2, icon: 'add', opt: { plan: [[6, 2], [4, 4]] } }],
        ch: { kinds: ['add'], rounds: 4, opt: { max: 8 } } },
      { goal: 'Adding to 10', acts: [
        { t: 'Apple adding', s: 'add', rounds: 3, icon: 'add', opt: { plan: [[5, 4], [6, 3], [7, 2]] } },
        { t: 'Make ten', s: 'add', rounds: 3, icon: 'add', opt: { plan: [[5, 5], [8, 2], [6, 4]] } },
        { t: 'Mixed adding', s: 'add', rounds: 3, icon: 'add', opt: { plan: [[2, 7], [3, 6], [4, 5]] } }],
        ch: { kinds: ['add'], rounds: 5, opt: { max: 10 } } }] },
    { id: 'ma3', name: 'Taking away', goal: 'Bolo eats some apples. How many are left?', icon: 'sub', levels: [
      { goal: 'Taking away from 5', acts: [
        { t: 'Hungry Bolo', s: 'sub', rounds: 3, icon: 'sub', opt: { plan: [[3, 1], [4, 2], [5, 1]] } },
        { t: 'More taking away', s: 'sub', rounds: 3, icon: 'sub', opt: { plan: [[5, 2], [4, 1], [3, 2]] } }],
        ch: { kinds: ['sub'], rounds: 4, opt: { max: 5 } } },
      { goal: 'Taking away from 8', acts: [
        { t: 'Hungry Bolo', s: 'sub', rounds: 3, icon: 'sub', opt: { plan: [[6, 2], [7, 3], [8, 4]] } },
        { t: 'More taking away', s: 'sub', rounds: 3, icon: 'sub', opt: { plan: [[8, 2], [6, 3], [7, 4]] } },
        { t: 'Count what is left', s: 'sub', rounds: 2, icon: 'sub', opt: { plan: [[8, 5], [7, 1]] } }],
        ch: { kinds: ['sub'], rounds: 4, opt: { max: 8 } } },
      { goal: 'Taking away from 10', acts: [
        { t: 'Hungry Bolo', s: 'sub', rounds: 3, icon: 'sub', opt: { plan: [[10, 3], [9, 4], [10, 5]] } },
        { t: 'Very hungry Bolo', s: 'sub', rounds: 3, icon: 'sub', opt: { plan: [[10, 2], [9, 5], [10, 6]] } },
        { t: 'Add or take away', s: 'add', rounds: 2, icon: 'add', opt: { plan: [[6, 4], [3, 6]] } }],
        ch: { kinds: ['sub', 'add'], rounds: 5, opt: { max: 10 } } }] },
    { id: 'ma4', name: 'Shapes', goal: 'Name circles, squares, triangles, stars and rectangles', icon: 'shape', levels: [
      { goal: 'Circles, squares and triangles', acts: [
        { t: 'Shape train', s: 'shapes', rounds: 4, icon: 'shape' },
        { t: 'Shape hunt', s: 'hunt', rounds: 3, icon: 'hunt', opt: { plan: ['triangle', 'circle', 'square'] } }],
        ch: { kinds: ['shape'], rounds: 3 } },
      { goal: 'Stars and rectangles too', acts: [
        { t: 'Shape hunt', s: 'hunt', rounds: 3, icon: 'hunt', opt: { plan: ['star', 'rect', 'circle'] } },
        { t: 'Shape train', s: 'shapes', rounds: 4, icon: 'shape' },
        { t: 'Shape hunt 2', s: 'hunt', rounds: 3, icon: 'hunt', opt: { plan: ['square', 'star', 'triangle'] } }],
        ch: { kinds: ['shape'], rounds: 4 } },
      { goal: 'Every shape, faster', acts: [
        { t: 'Shape hunt', s: 'hunt', rounds: 4, icon: 'hunt', opt: { plan: ['rect', 'triangle', 'star', 'circle'] } },
        { t: 'Shape train', s: 'shapes', rounds: 4, icon: 'shape' },
        { t: 'Shape hunt 2', s: 'hunt', rounds: 4, icon: 'hunt', opt: { plan: ['square', 'rect', 'circle', 'star'] } }],
        ch: { kinds: ['shape'], rounds: 5 } }] },
    { id: 'ma5', name: 'Big and small', goal: 'Compare sizes and find more or fewer', icon: 'size', levels: [
      { goal: 'Biggest and smallest', acts: [
        { t: 'Biggest or smallest', s: 'size', rounds: 4, icon: 'size' },
        { t: 'More or fewer', s: 'more', rounds: 3, icon: 'cookie' }],
        ch: { kinds: ['size'], rounds: 3 } },
      { goal: 'More and fewer', acts: [
        { t: 'More or fewer', s: 'more', rounds: 3, icon: 'cookie' },
        { t: 'Biggest or smallest', s: 'size', rounds: 4, icon: 'size' },
        { t: 'More or fewer 2', s: 'more', rounds: 3, icon: 'cookie' }],
        ch: { kinds: ['size', 'more'], rounds: 4 } },
      { goal: 'Sizes and amounts mixed', acts: [
        { t: 'Biggest or smallest', s: 'size', rounds: 5, icon: 'size' },
        { t: 'More or fewer', s: 'more', rounds: 4, icon: 'cookie' },
        { t: 'Count and compare', s: 'count', rounds: 2, icon: 'apple', opt: { plan: [6, 9] } }],
        ch: { kinds: ['size', 'more', 'count'], rounds: 5, opt: { range: [3, 9] } } }] },
    { id: 'ma6', name: 'Patterns', goal: 'Spot a pattern and say what comes next', icon: 'pattern', levels: [
      { goal: 'Two-step patterns', acts: [
        { t: 'Fruit patterns', s: 'pattern', rounds: 3, icon: 'pattern', opt: { plan: ['AB', 'AB', 'AB'] } },
        { t: 'More patterns', s: 'pattern', rounds: 3, icon: 'pattern', opt: { plan: ['AB', 'AAB', 'AB'] } }],
        ch: { kinds: ['pattern'], rounds: 3, opt: { patterns: ['AB'] } } },
      { goal: 'Longer patterns', acts: [
        { t: 'Fruit patterns', s: 'pattern', rounds: 3, icon: 'pattern', opt: { plan: ['AAB', 'ABB', 'AAB'] } },
        { t: 'More patterns', s: 'pattern', rounds: 3, icon: 'pattern', opt: { plan: ['ABB', 'AB', 'AAB'] } }],
        ch: { kinds: ['pattern'], rounds: 4, opt: { patterns: ['AB', 'AAB', 'ABB'] } } },
      { goal: 'Three-fruit patterns', acts: [
        { t: 'Tricky patterns', s: 'pattern', rounds: 3, icon: 'pattern', opt: { plan: ['ABC', 'ABB', 'ABC'] } },
        { t: 'Super patterns', s: 'pattern', rounds: 3, icon: 'pattern', opt: { plan: ['AAB', 'ABC', 'ABC'] } }],
        ch: { kinds: ['pattern'], rounds: 5, opt: { patterns: ['AB', 'AAB', 'ABB', 'ABC'] } } }] }] },
  { id: 'en', name: 'English', col: '#2f7df6', dark: '#1f5ed0', icon: 'letter', blurb: 'The alphabet, sounds, writing, words and verbs', topics: [
    { id: 'en1', name: 'The alphabet', goal: 'Know all the letters from a to z in order', icon: 'abc', levels: [
      { goal: 'Letters a to m', acts: [
        { t: 'Letter balloons', s: 'spot', rounds: 4, icon: 'balloon', opt: { letters: AM } },
        { t: 'Letter stones', s: 'steps', rounds: 2, icon: 'stones', opt: { seqs: [AM.slice(0, 7), AM.slice(7)] } },
        { t: 'Letter balloons 2', s: 'spot', rounds: 4, icon: 'balloon', opt: { letters: AM } }],
        ch: { kinds: ['spot', 'next'], opt: { letters: AM } } },
      { goal: 'Letters n to z', acts: [
        { t: 'Letter balloons', s: 'spot', rounds: 4, icon: 'balloon', opt: { letters: NZ } },
        { t: 'Letter stones', s: 'steps', rounds: 2, icon: 'stones', opt: { seqs: [NZ.slice(0, 7), NZ.slice(7)] } },
        { t: 'Letter balloons 2', s: 'spot', rounds: 4, icon: 'balloon', opt: { letters: NZ } }],
        ch: { kinds: ['spot', 'next'], opt: { letters: NZ } } },
      { goal: 'The whole alphabet', acts: [
        { t: 'Letter balloons', s: 'spot', rounds: 5, icon: 'balloon', opt: { letters: AZ, rounds: 5 } },
        { t: 'Letter stones a to j', s: 'steps', rounds: 2, icon: 'stones', opt: { seqs: [AZ.slice(0, 10), AZ.slice(10, 18)] } },
        { t: 'Letter stones r to z', s: 'steps', rounds: 2, icon: 'stones', opt: { seqs: [AZ.slice(18), AZ.slice(4, 12)] } }],
        ch: { kinds: ['spot', 'next'], rounds: 6, opt: { letters: AZ } } }] },
    { id: 'en2', name: 'Big letters', goal: 'Match big letters to little letters', icon: 'upper', levels: [
      { goal: 'Big A to M', acts: [
        { t: 'Big letters A to G', s: 'spot', rounds: 4, icon: 'upper', opt: { letters: AM.slice(0, 7), upper: true } },
        { t: 'Big letters H to M', s: 'spot', rounds: 4, icon: 'upper', opt: { letters: AM.slice(7), upper: true } }],
        ch: { kinds: ['spot'], rounds: 4, opt: { letters: AM, upper: true } } },
      { goal: 'Big N to Z', acts: [
        { t: 'Big letters N to T', s: 'spot', rounds: 4, icon: 'upper', opt: { letters: NZ.slice(0, 7), upper: true } },
        { t: 'Big letters U to Z', s: 'spot', rounds: 4, icon: 'upper', opt: { letters: NZ.slice(7), upper: true } }],
        ch: { kinds: ['spot'], rounds: 4, opt: { letters: NZ, upper: true } } },
      { goal: 'Every big letter', acts: [
        { t: 'Big letter balloons', s: 'spot', rounds: 5, icon: 'upper', opt: { letters: AZ, upper: true, rounds: 5 } },
        { t: 'Big letter stones', s: 'steps', rounds: 2, icon: 'stones', opt: { seqs: [AZ.slice(0, 7), AZ.slice(13, 20)], upper: true } }],
        ch: { kinds: ['spot'], rounds: 5, opt: { letters: AZ, upper: true } } }] },
    { id: 'en3', name: 'Writing letters', goal: 'Trace letters with the right strokes', icon: 'pen', levels: [
      { goal: 'Straight letters', acts: [
        { t: 'Write l, i and t', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['l', 'i', 't'] } },
        { t: 'Find l, i and t', s: 'spot', rounds: 3, icon: 'balloon', opt: { letters: ['l', 'i', 't'], rounds: 3 } },
        { t: 'Write h, n and m', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['h', 'n', 'm'] } }],
        ch: { kinds: ['spot'], rounds: 3, opt: { letters: ['l', 'i', 't'] } } },
      { goal: 'Round letters', acts: [
        { t: 'Write c, o and a', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['c', 'o', 'a'] } },
        { t: 'Find c, o and a', s: 'spot', rounds: 3, icon: 'balloon', opt: { letters: ['c', 'o', 'a'], rounds: 3 } },
        { t: 'Write e, s and d', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['e', 's', 'd'] } }],
        ch: { kinds: ['spot'], rounds: 3, opt: { letters: ['c', 'o', 'a'] } } },
      { goal: 'All six letters', acts: [
        { t: 'Write t, a and i', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['t', 'a', 'i'] } },
        { t: 'Write l, o and c', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['l', 'o', 'c'] } },
        { t: 'Write b, d and p', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['b', 'd', 'p'] } }],
        ch: { kinds: ['spot'], rounds: 4, opt: { letters: ['l', 'i', 't', 'c', 'o', 'a'] } } }] },
    { id: 'en4', name: 'Letter sounds', goal: 'Hear the first sound in a word: s a t p i n', icon: 'snake', levels: [
      { goal: 'Sounds s, a and t', acts: [
        { t: 'Sounds s, a, t', s: 'letters', rounds: 3, icon: 'letter', opt: { letters: ['s', 'a', 't'] } },
        { t: 'Sound hunt', s: 'safari', rounds: 3, icon: 'snake', opt: { letters: ['s', 'a', 't'] } },
        { t: 'Write s, a and t', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['s', 'a', 't'] } }],
        ch: { kinds: ['letter'], rounds: 3, opt: { letters: ['s', 'a', 't'] } } },
      { goal: 'Sounds p, i and n', acts: [
        { t: 'Sounds p, i, n', s: 'letters', rounds: 3, icon: 'letter', opt: { letters: ['p', 'i', 'n'] } },
        { t: 'Sound hunt', s: 'safari', rounds: 3, icon: 'snake', opt: { letters: ['p', 'i', 'n'] } },
        { t: 'Write p, i and n', s: 'brush', rounds: 3, icon: 'pen', opt: { latin: true, chars: ['p', 'i', 'n'] } }],
        ch: { kinds: ['letter'], rounds: 3, opt: { letters: ['p', 'i', 'n'] } } },
      { goal: 'All six sounds', acts: [
        { t: 'Sound hunt', s: 'safari', rounds: 4, icon: 'snake', opt: { letters: ['s', 'a', 't', 'p'] } },
        { t: 'Sound hunt 2', s: 'safari', rounds: 4, icon: 'snake', opt: { letters: ['i', 'n', 's', 't'] } }],
        ch: { kinds: ['letter'], rounds: 5, opt: { letters: ['s', 'a', 't', 'p', 'i', 'n'] } } }] },
    { id: 'en5', name: 'First words', goal: 'Read and spell short words', icon: 'rocket', levels: [
      { goal: 'sun, pig and cup', acts: [
        { t: 'Word rocket', s: 'rocket', rounds: 3, icon: 'rocket', opt: { words: ['sun', 'pig', 'cup'] } }],
        ch: { kinds: ['word'], rounds: 3, opt: { words: ['sun', 'pig', 'cup'] } } },
      { goal: 'hat, top and nut', acts: [
        { t: 'Word rocket', s: 'rocket', rounds: 3, icon: 'rocket', opt: { words: ['hat', 'top', 'nut'] } }],
        ch: { kinds: ['word'], rounds: 3, opt: { words: ['hat', 'top', 'nut'] } } },
      { goal: 'All six words', acts: [
        { t: 'Word rocket', s: 'rocket', rounds: 3, icon: 'rocket', opt: { words: ['pig', 'hat', 'sun'] } },
        { t: 'Word rocket 2', s: 'rocket', rounds: 3, icon: 'rocket', opt: { words: ['cup', 'nut', 'top'] } }],
        ch: { kinds: ['word'], rounds: 5, opt: { words: ['sun', 'pig', 'cup', 'hat', 'top', 'nut'] } } }] },
    { id: 'en6', name: 'Action words', goal: 'Learn verbs with puzzles that come alive', icon: 'puzzle', levels: [
      { goal: 'jump and eat', acts: [
        { t: 'Jump and eat', s: 'puzzle', rounds: 2, icon: 'puzzle', opt: { verbs: ['jump', 'eat'] } }],
        ch: { kinds: ['verb'], rounds: 3, opt: { verbs: ['jump', 'eat', 'sleep'] } } },
      { goal: 'fly and swim', acts: [
        { t: 'Fly and swim', s: 'puzzle', rounds: 2, icon: 'puzzle', opt: { verbs: ['fly', 'swim'] } }],
        ch: { kinds: ['verb'], rounds: 3, opt: { verbs: ['fly', 'swim', 'jump'] } } },
      { goal: 'scare and sleep', acts: [
        { t: 'Scare and sleep', s: 'puzzle', rounds: 2, icon: 'puzzle', opt: { verbs: ['scare', 'sleep'] } }],
        ch: { kinds: ['verb'], rounds: 5, opt: { verbs: ['jump', 'eat', 'fly', 'swim', 'scare', 'sleep'] } } }] }] },
  { id: 'zh', name: 'Chinese 中文', col: '#e2412f', dark: '#a82a1c', icon: 'hanzi', blurb: 'Picture characters, numbers and brush writing', topics: [
    { id: 'zh1', name: 'Picture characters', goal: 'Read characters that grew from pictures', icon: 'hanzi', levels: [
      { goal: '日 月 山 火', acts: [
        { t: 'Picture magic', s: 'zhpics', rounds: 4, icon: 'hanzi', opt: { chars: zh4a } },
        { t: 'Lantern pop', s: 'lanterns', rounds: 4, icon: 'lantern', opt: { chars: zh4a, pool: zh4a } },
        { t: 'Write 日 and 山', s: 'brush', rounds: 2, icon: 'brush', opt: { chars: ['日', '山'] } }],
        ch: { kinds: ['zh'], rounds: 4, opt: { chars: zh4a } } },
      { goal: '水 木 鱼 鸟', acts: [
        { t: 'Picture magic', s: 'zhpics', rounds: 4, icon: 'fish', opt: { chars: zh4b } },
        { t: 'Lantern pop', s: 'lanterns', rounds: 4, icon: 'lantern', opt: { chars: zh4b, pool: zh4b } },
        { t: 'Write 木 and 口', s: 'brush', rounds: 2, icon: 'brush', opt: { chars: ['木', '口'] } }],
        ch: { kinds: ['zh'], rounds: 4, opt: { chars: zh4b } } },
      { goal: 'All eight mixed', acts: [
        { t: 'Lantern pop', s: 'lanterns', rounds: 4, icon: 'lantern', opt: { chars: ['日', '水', '山', '鸟'], pool: [...zh4a, ...zh4b] } },
        { t: 'Lantern pop 2', s: 'lanterns', rounds: 4, icon: 'lantern', opt: { chars: ['月', '木', '火', '鱼'], pool: [...zh4a, ...zh4b] } }],
        ch: { kinds: ['zh'], rounds: 5, opt: { chars: [...zh4a, ...zh4b] } } }] },
    { id: 'zh2', name: 'Numbers and brush', goal: 'Count 一 二 三 and write first characters', icon: 'brush', levels: [
      { goal: '一 二 三', acts: [
        { t: 'Count in Chinese', s: 'count', rounds: 3, icon: 'zhnum', opt: { zh: true, plan: [2, 3, 1] } },
        { t: 'Write 一 二 三', s: 'brush', rounds: 3, icon: 'brush', opt: { chars: ['一', '二', '三'] } }],
        ch: { kinds: ['zhnum'], rounds: 3 } },
      { goal: '十 人 大', acts: [
        { t: 'Write 十 人 大', s: 'brush', rounds: 3, icon: 'brush', opt: { chars: ['十', '人', '大'] } },
        { t: 'Lantern pop', s: 'lanterns', rounds: 4, icon: 'lantern', opt: { chars: ['十', '人', '大'], pool: ['十', '人', '大', '一', '二', '三'] } }],
        ch: { kinds: ['zh'], rounds: 3, opt: { chars: ['十', '人', '大'] } } },
      { goal: 'Count, read and write', acts: [
        { t: 'Count in Chinese', s: 'count', rounds: 3, icon: 'zhnum', opt: { zh: true, plan: [3, 1, 2] } },
        { t: 'Write 一 十 大', s: 'brush', rounds: 3, icon: 'brush', opt: { chars: ['一', '十', '大'] } },
        { t: 'Lantern pop', s: 'lanterns', rounds: 4, icon: 'lantern', opt: { chars: ['二', '人', '三', '十'], pool: ['一', '二', '三', '十', '人', '大'] } },
        { t: 'Write 上 and 下', s: 'brush', rounds: 2, icon: 'brush', opt: { chars: ['上', '下'] } }],
        ch: { kinds: ['zhnum', 'zh'], rounds: 5, opt: { chars: ['一', '二', '三', '十', '人', '大'] } } }] }] },
  { id: 'hf', name: 'Habits and focus', col: '#7c5cfa', dark: '#5a3ed0', icon: 'star', blurb: 'Calm breathing, focus and healthy habits', topics: [
    { id: 'hf1', name: 'Calm and focus', goal: 'Breathe slowly and keep your eyes on the stars', icon: 'star', acts: [
      { t: 'Balloon breaths', s: 'breathe', rounds: 3, icon: 'balloon' },
      { t: 'Star catcher', s: 'stars', rounds: 0, icon: 'star' }] },
    { id: 'hf2', name: 'Healthy habits', goal: 'Brush teeth and take a bath with Bolo', icon: 'toothbrush', acts: [
      { t: 'Brush teeth', s: 'teeth', rounds: 0, icon: 'toothbrush' },
      { t: 'Bath time', s: 'bath', rounds: 0, icon: 'sponge' }] }] }
];
export const TOPIC = {}, SUBJ = {};
/* turn the curriculum into activity definitions the game runner understands */
export function buildActs(ACT) {
  const mk = (unit, acts, ch, sub, chName) => {
    acts.forEach((a, i) => { const id = `${unit.id}.${i}`; ACT[id] = Object.assign({ area: sub.id, col: sub.col, topic: unit.id, topicName: unit.name }, a); unit.ids.push(id); });
    if (ch) { const id = `${unit.id}.c`; ACT[id] = { area: sub.id, col: '#3b2a8a', t: `${chName} challenge`, s: 'check', rounds: ch.rounds || 5, icon: 'castle', opt: Object.assign({ kinds: ch.kinds }, ch.opt || {}), topic: unit.id, topicName: unit.goal ? unit.goal.toLowerCase() : unit.name.toLowerCase(), challenge: true, level: unit.lv }; unit.ids.push(id); }
  };
  for (const sub of SUBJECTS) {
    SUBJ[sub.id] = sub;
    for (const tp of sub.topics) {
      tp.sub = sub.id; tp.col = sub.col; tp.ids = []; TOPIC[tp.id] = tp;
      if (tp.levels) {
        tp.lv = tp.levels.map((L, k) => {
          const lv = LEVELS[k]; const u = { id: tp.id + lv.k, parent: tp.id, k, lv: lv.k, lvName: lv.name, scene: lv.scene, reward: lv.reward, name: tp.name, goal: L.goal, sub: sub.id, col: sub.col, icon: tp.icon, ids: [] };
          mk(u, L.acts, L.ch, sub, `${lv.name} ${tp.name.toLowerCase()}`);
          TOPIC[u.id] = u; tp.ids.push(...u.ids); return u;
        });
      } else { tp.ids = []; mk(tp, tp.acts, tp.ch, sub, tp.name); }
    }
  }
}
/* a level opens once the level before it has its challenge done */
export function levelOpen(u, done) { if (!u.parent) return true; if (u.k === 0) return true; const prev = TOPIC[u.parent].lv[u.k - 1]; return done[prev.id + '.c'] !== undefined; }
