const { makeMachine, assembleFile, runUntilIdle } = require('./harness');
const r = assembleFile(__dirname + '/../src/software/basic.asm');
const { m, term, printer, deck } = makeMachine();
for (const s of r.segments) m.loadBytes(s.addr, s.data);
m.cpu.pc = r.start; m.cpu.sp = 0; m.running = true;

const cases = process.argv[2] ? [require('fs').readFileSync(process.argv[2], 'utf8')] : null;
function session(lines) {
  for (const l of lines) { term.type(l + '\r'); runUntilIdle(m, term); }
}
runUntilIdle(m, term);
const script = (cases ? cases[0] : `
10 FOR I = 1 TO 5
20 PRINT "HELLO FROM ALTAIR"
30 NEXT I
40 END
RUN
LIST
PRINT 2+3*4, (2+3)*4, -7/2, -7 MOD 2, 100/7
PRINT 1=1, 1<>1, 3<5 AND 2>1, NOT 0, 5 OR 2
A=10:B=20:PRINT A;B;A+B
A$="ALTAIR":B$=" 8800":C$=A$+B$:PRINT C$;LEN(C$)
PRINT LEFT$(C$,3);"|";RIGHT$(C$,4);"|";MID$(C$,2,3);"|";MID$(C$,8)
PRINT CHR$(65);ASC("Z");VAL("123")+1;STR$(-45);"|"
IF A$="ALTAIR" THEN PRINT "EQUAL"
IF A$<"BETA" THEN PRINT "LESS"
NEW
10 DIM X(20)
20 FOR I=0 TO 20 STEP 2:X(I)=I*I:NEXT
30 S=0:FOR I=0 TO 20:S=S+X(I):NEXT I
40 PRINT "SUM=";S
50 GOSUB 100:PRINT "BACK"
60 FOR K=10 TO 1 STEP -3:PRINT K;:NEXT:PRINT
70 READ P,Q$,R:PRINT P;Q$;R
80 ON 2 GOTO 200,300,400
100 PRINT "IN SUB":RETURN
200 PRINT "TWO":END
300 PRINT "THREE":END
900 DATA 7,"TEXT, WITH COMMA",-9
RUN
PRINT FRE(0)
PRINT PEEK(256);INP(255)
POKE 30000,77:PRINT PEEK(30000)
PRINT 32767+1;-32768-1;300*300
PRINT RND(10)>0 AND RND(10)<11
PRINT &HFF;&O17;ABS(-5);SGN(-3);SGN(0)
PRINT 1/0
GOTO 9999
X(25)=1
PRINT TAB(10);"X";TAB(3);"Y"
LPRINT "PRINTER LINE 1"
LPRINT "PRINTER";42
NEW
10 INPUT "NAME";N$
20 INPUT "AGE";A
30 PRINT "HI ";N$;", AGE";A
RUN
LUCAS
42
10 PRINT "LOOP":GOTO 10
RUN
`).trim().split('\n');
// the infinite loop test: send ctrl-C after RUN
for (const l of script) {
  if (l === 'RUN' && script.indexOf(l) === script.lastIndexOf(l)) {}
  term.type(l + '\r'); runUntilIdle(m, term, 20e6);
}
term.type('\x03'); runUntilIdle(m, term);
// cassette save/load
term.type('NEW\r10 PRINT "FROM TAPE"\r'); runUntilIdle(m, term);
deck.press('REC'); term.type('CSAVE "P"\r'); runUntilIdle(m, term);
deck.press('STOP'); deck.pos = 0;
term.type('NEW\rLIST\r'); runUntilIdle(m, term);
deck.press('PLAY'); term.type('CLOAD "P"\r'); runUntilIdle(m, term);
term.type('LIST\rRUN\r'); runUntilIdle(m, term);
console.log(term.out.replace(/\r/g, ''));
console.log('--- printer ---\n' + printer.lines.join('\n'));
console.log('--- tape bytes:', deck.tape.data.length);
