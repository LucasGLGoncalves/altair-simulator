;=======================================================================
;  TINY BASIC 8800  -  V1.0
;  An original integer BASIC interpreter for the Altair 8800 simulator.
;
;  * 16-bit signed integers (-32768..32767), variables A-Z
;  * string variables A$-Z$ (up to 63 characters)
;  * one-dimension arrays A(n)-Z(n) with DIM
;  * PRINT INPUT LET IF/THEN GOTO GOSUB RETURN FOR/TO/STEP NEXT ON..GOTO/GOSUB
;    REM END STOP DIM READ DATA RESTORE POKE OUT WAIT CLS LPRINT
;    LIST LLIST RUN NEW CLEAR CSAVE CLOAD
;  * functions ABS SGN RND PEEK INP LEN ASC VAL FRE USR
;              CHR$ STR$ LEFT$ RIGHT$ MID$ INKEY$ TAB
;  * operators + - * / MOD  = <> < > <= >=  AND OR NOT
;
;  Console: 88-2SIO port A (10h/11h). With sense switch A15 up at start
;  the console is the 88-SIO (00h/01h).  Printer: 88-LPC (02h/03h).
;  Cassette: 88-ACR (06h/07h).
;=======================================================================

        ORG     0100H

SIOS    EQU     00H
SIOD    EQU     01H
ACIAS   EQU     10H
ACIAD   EQU     11H
LPTS    EQU     02H
LPTD    EQU     03H
CASS    EQU     06H
CASD    EQU     07H
MEMLIM  EQU     0CCH            ; high byte: never use memory at/above CC00h
SLEN    EQU     63
SSIZ    EQU     64
NSTR    EQU     8               ; string temporaries
CR      EQU     0DH
LF      EQU     0AH

T_PRINT EQU     80H
T_INPUT EQU     81H
T_LET   EQU     82H
T_IF    EQU     83H
T_THEN  EQU     84H
T_GOTO  EQU     85H
T_GOSUB EQU     86H
T_RET   EQU     87H
T_FOR   EQU     88H
T_TO    EQU     89H
T_STEP  EQU     8AH
T_NEXT  EQU     8BH
T_REM   EQU     8CH
T_END   EQU     8DH
T_STOP  EQU     8EH
T_DIM   EQU     8FH
T_READ  EQU     90H
T_DATA  EQU     91H
T_REST  EQU     92H
T_POKE  EQU     93H
T_OUT   EQU     94H
T_CLS   EQU     95H
T_LPRT  EQU     96H
T_ON    EQU     97H
T_LIST  EQU     98H
T_RUN   EQU     99H
T_NEW   EQU     9AH
T_CLEAR EQU     9BH
T_LLIST EQU     9CH
T_CSAVE EQU     9DH
T_CLOAD EQU     9EH
T_WAIT  EQU     9FH
T_ABS   EQU     0A0H
T_USR   EQU     0A9H
T_CHRS  EQU     0AAH
T_STRS  EQU     0ABH
T_LEFTS EQU     0ACH
T_RIGHTS EQU    0ADH
T_MIDS  EQU     0AEH
T_TAB   EQU     0AFH
T_NOT   EQU     0B0H
T_AND   EQU     0B1H
T_OR    EQU     0B2H
T_MOD   EQU     0B3H
T_INKEY EQU     0B4H

;-----------------------------------------------------------------------
; Cold start
;-----------------------------------------------------------------------
COLD:   LXI     SP,ISTACK
        IN      0FFH            ; sense switches
        ANI     80H
        JZ      CS1
        LXI     H,CSTS          ; console on 88-SIO
        SHLD    CONST+1
        LXI     H,CINS
        SHLD    CONIN+1
        LXI     H,COUTS
        SHLD    CONOUT+1
CS1:    MVI     A,03H           ; 6850 master reset
        OUT     ACIAS
        MVI     A,11H           ; 8 bits, 2 stop, /16
        OUT     ACIAS
        LXI     H,1
        SHLD    SEED
        XRA     A
        STA     KEYBUF
        STA     OUTCOL
        STA     OUTDEV
        ; find top of memory, 256-byte steps
        LXI     H,(PROG+511) AND 0FF00H
MP1:    MOV     A,H
        CPI     MEMLIM
        JNC     MP2
        MOV     B,M
        MVI     A,55H
        MOV     M,A
        CMP     M
        JNZ     MP2
        MVI     A,0AAH
        MOV     M,A
        CMP     M
        MOV     M,B
        JNZ     MP2
        INR     H
        JMP     MP1
MP2:    SHLD    STKTOP
        SPHL
        LXI     D,-256
        DAD     D
        SHLD    STKLIM
        LXI     H,MBANR
        CALL    PRMSG
        CALL    DONEW
        ; bytes free
        LHLD    STKLIM
        MOV     A,L
        SUI     LOW (PROG+1)
        MOV     E,A
        MOV     A,H
        SBI     HIGH (PROG+1)
        MOV     D,A
        CALL    PRUNUM
        LXI     H,MFREE
        CALL    PRMSG
        JMP     WARM

;-----------------------------------------------------------------------
; Command loop
;-----------------------------------------------------------------------
WARMOK: CALL    CRLFC
WARM:   LHLD    STKTOP
        SPHL
        CALL    RESETX
        LXI     H,MOK
        CALL    PRMSG
CMDLP:  LHLD    STKTOP
        SPHL
        CALL    RESETX
        CALL    GETLINE         ; HL = LBUF
        CALL    GETC
        ORA     A
        JZ      CMDLP
        CPI     '0'
        JC      DIRECT
        CPI     '9'+1
        JNC     DIRECT
        CALL    EXNUM           ; DE = line number
        MOV     A,D
        ORA     A
        JM      SNERR
        ORA     E
        JZ      SNERR
        XCHG
        SHLD    LINNUM
        XCHG
        CALL    CRUNCH          ; HL = TBUF
        SHLD    TXTSRC
        LHLD    LINNUM
        XCHG
        CALL    FINDLN
        CZ      DELLN
        LHLD    TXTSRC
        CALL    GETC
        ORA     A
        JZ      CMD2
        LHLD    LINNUM
        XCHG
        CALL    FINDLN
        CALL    INSLN
CMD2:   CALL    CLEARV
        JMP     CMDLP

DIRECT: CALL    CRUNCH
        JMP     EXSTMT

RESETX: XRA     A
        STA     OUTDEV
        STA     CSN
        LXI     H,CSTACK
        SHLD    CSP
        LXI     H,0
        SHLD    CURLP
        SHLD    CURLN
        LXI     H,STRSTK
        SHLD    STRSP
        RET

;-----------------------------------------------------------------------
; Statement execution
;-----------------------------------------------------------------------
EXSTMT: PUSH    H
        LXI     H,STRSTK
        SHLD    STRSP
        POP     H
        CALL    CHKBRK
        CALL    GETC
        ORA     A
        JZ      ENDLN
        CPI     ':'
        JZ      EXNXT
        CPI     80H
        JC      EXLET
        CPI     0A0H
        JNC     SNERR
        INX     H
        SUI     80H
        ADD     A
        PUSH    H
        MOV     E,A
        MVI     D,0
        LXI     H,STMTAB
        DAD     D
        MOV     E,M
        INX     H
        MOV     D,M
        XCHG
        XTHL
        RET
EXNXT:  INX     H
        JMP     EXSTMT

STMTEND: CALL   GETC
        CPI     ':'
        JZ      EXNXT
        ORA     A
        JNZ     SNERR
ENDLN:  LHLD    CURLP
        MOV     A,H
        ORA     L
        JZ      WARMOK
        MOV     E,M
        MVI     D,0
        DAD     D
RUNLN:  MOV     A,M
        ORA     A
        JZ      WARMOK
        SHLD    CURLP
        INX     H
        MOV     E,M
        INX     H
        MOV     D,M
        INX     H
        XCHG
        SHLD    CURLN
        XCHG
        JMP     EXSTMT

STMTAB: DW      SPRINT,SINPUT,SLET,SIF,SNERR,SGOTO,SGOSUB,SRET
        DW      SFOR,SNERR,SNERR,SNEXT,SREM,SEND,SSTOP,SDIM
        DW      SREAD,SREM,SREST,SPOKE,SOUT,SCLS,SLPRT,SON
        DW      SLIST,SRUN,SNEW,SCLEAR,SLLIST,SCSAVE,SCLOAD,SWAIT

SREM:   JMP     ENDLN
SEND:   JMP     WARMOK
SSTOP:  JMP     BREAK
SLET:   JMP     EXLET
SNEW:   CALL    DONEW
        JMP     WARM
SCLEAR: PUSH    H
        CALL    CLEARV
        POP     H
        JMP     STMTEND
SREST:  LXI     D,0
        XCHG
        SHLD    DATPTR
        XCHG
        JMP     STMTEND
SCLS:   MVI     A,1AH
        CALL    OUTCH
        XRA     A
        STA     OUTCOL
        JMP     STMTEND

SRUN:   PUSH    H
        CALL    CLEARV
        POP     H
        CALL    GETC
        ORA     A
        JZ      SRUN1
        CPI     ':'
        JNZ     SGOTO
SRUN1:  LXI     H,PROG
        JMP     RUNLN

SGOTO:  CALL    EXPR
GOTODE: CALL    FINDLN
        JNZ     ULERR
        JMP     RUNLN

SGOSUB: CALL    EXPR
GOSUBDE: PUSH   D
        PUSH    H
        CALL    CPUSH           ; HL = entry
        MVI     M,2
        INX     H
        INX     H
        XCHG
        LHLD    CURLP
        XCHG
        MOV     M,E
        INX     H
        MOV     M,D
        INX     H
        POP     D
        MOV     M,E
        INX     H
        MOV     M,D
        POP     D
        JMP     GOTODE

SRET:   CALL    CPOP
        JZ      RGERR
        MOV     A,M
        CPI     2
        JNZ     SRET
        INX     H
        INX     H
        MOV     E,M
        INX     H
        MOV     D,M
        INX     H
        XCHG
        SHLD    CURLP
        XCHG
        MOV     E,M
        INX     H
        MOV     D,M
        XCHG
        CALL    SETCLN
        JMP     STMTEND

SETCLN: PUSH    H
        LHLD    CURLP
        MOV     A,H
        ORA     L
        JZ      SCL1
        INX     H
        MOV     E,M
        INX     H
        MOV     D,M
        XCHG
SCL1:   SHLD    CURLN
        POP     H
        RET

; control stack: 16 entries of 10 bytes
; +0 type (1=FOR 2=GOSUB) +1 var +2 CURLP +4 text +6 limit +8 step
CPUSH:  LDA     CSN
        CPI     16
        JNC     OVERR
        INR     A
        STA     CSN
        LHLD    CSP
        PUSH    H
        LXI     D,10
        DAD     D
        SHLD    CSP
        POP     H
        RET
CPOP:   LDA     CSN
        ORA     A
        RZ
        DCR     A
        STA     CSN
        LHLD    CSP
        LXI     D,-10
        DAD     D
        SHLD    CSP
        ORI     0FFH
        RET

;--- FOR var = a TO b [STEP c]
SFOR:   CALL    GETC
        CALL    ISLET
        JC      SNERR
        SUI     'A'
        STA     FORVAR
        INX     H
        CALL    EXPECT
        DB      '='
        CALL    EXPR
        PUSH    H
        LDA     FORVAR
        CALL    VADDRA
        MOV     M,E
        INX     H
        MOV     M,D
        POP     H
        CALL    EXPECT
        DB      T_TO
        CALL    EXPR
        XCHG
        SHLD    FORLIM
        XCHG
        LXI     D,1
        CALL    GETC
        CPI     T_STEP
        JNZ     SFOR2
        INX     H
        CALL    EXPR
SFOR2:  XCHG
        SHLD    FORSTP
        XCHG
        SHLD    TXTSAV
        CALL    FORPRG
        CALL    CPUSH
        MVI     M,1
        INX     H
        LDA     FORVAR
        MOV     M,A
        INX     H
        XCHG
        LHLD    CURLP
        XCHG
        MOV     M,E
        INX     H
        MOV     M,D
        INX     H
        XCHG
        LHLD    TXTSAV
        XCHG
        MOV     M,E
        INX     H
        MOV     M,D
        INX     H
        XCHG
        LHLD    FORLIM
        XCHG
        MOV     M,E
        INX     H
        MOV     M,D
        INX     H
        XCHG
        LHLD    FORSTP
        XCHG
        MOV     M,E
        INX     H
        MOV     M,D
        LHLD    TXTSAV
        JMP     STMTEND

; remove an active FOR with the same variable (and everything above it)
FORPRG: LDA     CSN
        MOV     B,A
        LHLD    CSP
FP1:    MOV     A,B
        ORA     A
        RZ
        LXI     D,-10
        DAD     D
        DCR     B
        MOV     A,M
        CPI     1
        JNZ     FP1
        INX     H
        LDA     FORVAR
        CMP     M
        DCX     H
        JNZ     FP1
        SHLD    CSP
        MOV     A,B
        STA     CSN
        RET

;--- NEXT [var]
SNEXT:  CALL    GETC
        CALL    ISLET
        MVI     B,0FFH
        JC      SNX1
        SUI     'A'
        MOV     B,A
        INX     H
SNX1:   MOV     A,B
        STA     NXVAR
        SHLD    TXTSAV
SNX2:   LDA     CSN
        ORA     A
        JZ      NFERR
        LHLD    CSP
        LXI     D,-10
        DAD     D
        MOV     A,M
        CPI     1
        JNZ     NFERR
        SHLD    NXENT
        INX     H
        LDA     NXVAR
        CPI     0FFH
        JZ      SNX3
        CMP     M
        JZ      SNX3
        CALL    CPOP
        JMP     SNX2
SNX3:   MOV     A,M
        CALL    VADDRA
        SHLD    NXVADR
        MOV     E,M
        INX     H
        MOV     D,M             ; DE = value
        LHLD    NXENT
        LXI     B,8
        DAD     B
        MOV     C,M
        INX     H
        MOV     B,M             ; BC = step
        XCHG                    ; HL = value
        CALL    SADD            ; HL = value + step
        JC      SNXEND
        XCHG                    ; DE = new value
        LHLD    NXVADR
        MOV     M,E
        INX     H
        MOV     M,D
        LHLD    NXENT
        PUSH    B
        LXI     B,6
        DAD     B
        MOV     C,M
        INX     H
        MOV     B,M             ; BC = limit
        POP     PSW             ; A = step high byte
        XCHG                    ; HL = new value
        MOV     D,B
        MOV     E,C             ; DE = limit
        ORA     A
        JM      SNXN
        CALL    SCMP
        JC      SNXCON
        JZ      SNXCON
        JMP     SNXEND
SNXN:   CALL    SCMP
        JNC     SNXCON
SNXEND: CALL    CPOP
        LHLD    TXTSAV
        JMP     STMTEND
SNXCON: LHLD    NXENT
        INX     H
        INX     H
        MOV     E,M
        INX     H
        MOV     D,M
        INX     H
        XCHG
        SHLD    CURLP
        XCHG
        MOV     E,M
        INX     H
        MOV     D,M
        XCHG
        CALL    SETCLN
        JMP     STMTEND

;--- IF expr THEN line | statement     IF expr GOTO line
SIF:    CALL    EXPR
        MOV     A,D
        ORA     E
        JZ      ENDLN
        CALL    GETC
        CPI     T_GOTO
        JZ      SIF2
        CPI     T_THEN
        JNZ     SNERR
        INX     H
        CALL    GETC
        CPI     '0'
        JC      EXSTMT
        CPI     '9'+1
        JNC     EXSTMT
        JMP     SGOTO
SIF2:   INX     H
        JMP     SGOTO

;--- ON expr GOTO|GOSUB l1,l2,...
SON:    CALL    EXPR
        CALL    GETC
        CPI     T_GOTO
        JZ      SON1
        CPI     T_GOSUB
        JNZ     SNERR
SON1:   STA     ONTYPE
        INX     H
        MOV     A,D
        ORA     A
        JNZ     SONSK
        MOV     A,E
        ORA     A
        JZ      SONSK
        MOV     B,A
SON2:   DCR     B
        JZ      SON3
        CALL    GETC
        PUSH    B
        CALL    EXNUM
        POP     B
        CALL    GETC
        CPI     ','
        JNZ     STMTEND
        INX     H
        JMP     SON2
SON3:   CALL    GETC
        CALL    EXNUM
        PUSH    D
SON4:   CALL    GETC
        CPI     ','
        JNZ     SON5
        INX     H
        CALL    GETC
        CALL    EXNUM
        JMP     SON4
SON5:   POP     D
        LDA     ONTYPE
        CPI     T_GOSUB
        JZ      GOSUBDE
        JMP     GOTODE
SONSK:  CALL    GETC
        CPI     ','
        JZ      SONS1
        CPI     '0'
        JC      STMTEND
        CPI     '9'+1
        JNC     STMTEND
        CALL    EXNUM
        JMP     SONSK
SONS1:  INX     H
        JMP     SONSK

;--- assignment
EXLET:  CALL    GETC
        CALL    ISLET
        JC      SNERR
        INX     H
        MOV     A,M
        DCX     H
        CPI     '$'
        JZ      SLETS
        CALL    NUMVAR
        PUSH    D
        CALL    EXPECT
        DB      '='
        CALL    EXPR
        XTHL
        MOV     M,E
        INX     H
        MOV     M,D
        POP     H
        JMP     STMTEND
SLETS:  CALL    STRVAR
        PUSH    D
        CALL    EXPECT
        DB      '='
        CALL    SALLOC
        CALL    SEXPR
        XTHL
        XCHG
        CALL    SCOPY
        POP     H
        JMP     STMTEND

;--- DIM A(n)[,B(m)...]
SDIM:   CALL    GETC
        CALL    ISLET
        JC      SNERR
        SUI     'A'
        INX     H
        PUSH    PSW
        CALL    EXPECT
        DB      '('
        CALL    EXPR
        CALL    EXPECT
        DB      ')'
        POP     PSW
        PUSH    H
        ADD     A
        ADD     A
        MOV     C,A
        MVI     B,0
        LXI     H,ARRTAB
        DAD     B
        MOV     A,M
        INX     H
        ORA     M
        DCX     H
        JNZ     DDERR
        INX     D
        MOV     A,D
        ORA     A
        JM      FCERR
        CALL    DIMARR
        POP     H
        CALL    GETC
        CPI     ','
        JNZ     STMTEND
        INX     H
        JMP     SDIM

; DIMARR: HL = ARRTAB entry, DE = element count
DIMARR: PUSH    H
        PUSH    D
        LHLD    ARRTOP
        PUSH    H
        DAD     D
        JC      OMERR
        DAD     D
        JC      OMERR
        CALL    CHKLIM
        SHLD    ARRTOP
        POP     D               ; base
        PUSH    D
DZ1:    MOV     A,E
        CMP     L
        JNZ     DZ2
        MOV     A,D
        CMP     H
        JZ      DZ3
DZ2:    XRA     A
        STAX    D
        INX     D
        JMP     DZ1
DZ3:    POP     D               ; base
        POP     B               ; count
        POP     H               ; entry
        MOV     M,E
        INX     H
        MOV     M,D
        INX     H
        MOV     M,C
        INX     H
        MOV     M,B
        RET

;--- POKE addr,value
SPOKE:  CALL    EXPR
        PUSH    D
        CALL    EXPECT
        DB      ','
        CALL    EXPR
        MOV     A,E
        POP     D
        STAX    D
        JMP     STMTEND

;--- OUT port,value
SOUT:   CALL    EXPR
        MOV     A,E
        STA     IOCODE+1
        CALL    EXPECT
        DB      ','
        CALL    EXPR
        MVI     A,0D3H
        STA     IOCODE
        MVI     A,0C9H
        STA     IOCODE+2
        MOV     A,E
        CALL    IOCODE
        JMP     STMTEND

;--- WAIT port,mask : waits until (INP(port) AND mask) <> 0
SWAIT:  CALL    EXPR
        MOV     A,E
        STA     IOCODE+1
        CALL    EXPECT
        DB      ','
        CALL    EXPR
        MOV     A,E
        STA     WMASK
        MVI     A,0DBH
        STA     IOCODE
        MVI     A,0C9H
        STA     IOCODE+2
SW1:    CALL    CHKBRK
        CALL    IOCODE
        MOV     B,A
        LDA     WMASK
        ANA     B
        JZ      SW1
        JMP     STMTEND

;--- PRINT / LPRINT
SLPRT:  MVI     A,1
        STA     OUTDEV
SPRINT: CALL    GETC
        ORA     A
        JZ      PRCRLF
        CPI     ':'
        JZ      PRCRLF
PR1:    CPI     ';'
        JZ      PRSEMI
        CPI     ','
        JZ      PRCOM
        CPI     T_TAB
        JZ      PRTAB
        CALL    ISSTR
        JZ      PRSTR
        CALL    EXPR
        PUSH    H
        CALL    PRNUM
        POP     H
        JMP     PRNEXT
PRSTR:  CALL    SALLOC
        CALL    SEXPR
        PUSH    H
        XCHG
        CALL    PRSBUF
        CALL    SFREE1
        POP     H
PRNEXT: CALL    GETC
        ORA     A
        JZ      PRCRLF
        CPI     ':'
        JZ      PRCRLF
        JMP     PR1
PRSEMI: INX     H
        CALL    GETC
        ORA     A
        JZ      PRDONE
        CPI     ':'
        JZ      PRDONE
        JMP     PR1
PRCOM:  INX     H
        PUSH    H
PC1:    MVI     A,' '
        CALL    OUTCH
        LDA     OUTCOL
PC2:    SUI     14
        JZ      PC3
        JNC     PC2
        JMP     PC1
PC3:    POP     H
        CALL    GETC
        ORA     A
        JZ      PRDONE
        CPI     ':'
        JZ      PRDONE
        JMP     PR1
PRTAB:  INX     H
        CALL    PAREXP
        PUSH    H
PT1:    LDA     OUTCOL
        CMP     E
        JNC     PT2
        MVI     A,' '
        CALL    OUTCH
        JMP     PT1
PT2:    POP     H
        JMP     PRNEXT
PRCRLF: CALL    CRLF
PRDONE: XRA     A
        STA     OUTDEV
        JMP     STMTEND

;--- INPUT ["prompt";] var[,var...]
SINPUT: CALL    GETC
        CPI     '"'
        JNZ     SIN2
        CALL    SALLOC
        CALL    SPRIM
        PUSH    H
        XCHG
        CALL    PRSBUF
        CALL    SFREE1
        POP     H
        CALL    GETC
        CPI     ';'
        JZ      SIN1
        CPI     ','
        JNZ     SNERR
SIN1:   INX     H
SIN2:   SHLD    INVARS
SIN3:   MVI     A,'?'
        CALL    OUTCH
        MVI     A,' '
        CALL    OUTCH
        CALL    GETLINE
        SHLD    INPTR
        LHLD    INVARS
SIN4:   CALL    GETC
        CALL    ISLET
        JC      SNERR
        INX     H
        MOV     A,M
        DCX     H
        CPI     '$'
        JZ      SINS
        CALL    NUMVAR
        XCHG
        SHLD    INADDR
        XCHG
        SHLD    INVPTR
        LHLD    INPTR
        CALL    INNUM
        JC      SINRDO
        SHLD    INPTR
        LHLD    INADDR
        MOV     M,E
        INX     H
        MOV     M,D
        JMP     SINNX
SINS:   CALL    STRVAR
        XCHG
        SHLD    INADDR
        XCHG
        SHLD    INVPTR
        LHLD    INPTR
        CALL    INSTRG
        SHLD    INPTR
SINNX:  LHLD    INVPTR
        CALL    GETC
        CPI     ','
        JNZ     STMTEND
        INX     H
        SHLD    INVPTR
        LHLD    INPTR
        CALL    GETC
        CPI     ','
        JZ      SINN2
        ORA     A
        JNZ     SINRDO
        MVI     A,'?'
        CALL    OUTCH
        CALL    OUTCH
        MVI     A,' '
        CALL    OUTCH
        CALL    GETLINE
        SHLD    INPTR
        LHLD    INVPTR
        JMP     SIN4
SINN2:  INX     H
        SHLD    INPTR
        LHLD    INVPTR
        JMP     SIN4
SINRDO: LXI     H,MREDO
        CALL    PRMSG
        LHLD    INVARS
        JMP     SIN3

; INNUM: number from input text at HL -> DE. CY = bad input.
INNUM:  CALL    INNUM0
        RC
        CALL    GETC
        ORA     A
        RZ
        CPI     ','
        RZ
        STC
        RET
INNUM0: CALL    GETC
        MVI     B,0
        CPI     '-'
        JNZ     INN1
        INR     B
        INX     H
        JMP     INN2
INN1:   CPI     '+'
        JNZ     INN2
        INX     H
INN2:   CALL    GETC
        CPI     '&'
        JZ      INN4
        CPI     '0'
        RC
        CPI     '9'+1
        CMC
        RC
        PUSH    B
        CALL    EXNUM
        POP     B
INN3:   MOV     A,B
        ORA     A
        RZ
        CALL    NEGDE
        ORA     A
        RET
INN4:   PUSH    B
        CALL    EXHEX
        POP     B
        JMP     INN3

; INSTRG: copy input item at HL into string variable at (INADDR)
INSTRG: CALL    GETC
        PUSH    H
        LHLD    INADDR
        XCHG
        POP     H
        PUSH    D
        INX     D
        MVI     C,0
        CPI     '"'
        JZ      INSQ
INS1:   MOV     A,M
        ORA     A
        JZ      INS9
        CPI     ','
        JZ      INS9
        CALL    INSPUT
        INX     H
        JMP     INS1
INSQ:   INX     H
INSQ1:  MOV     A,M
        ORA     A
        JZ      INS9
        INX     H
        CPI     '"'
        JZ      INS9
        CALL    INSPUT
        JMP     INSQ1
INS9:   POP     D
        MOV     A,C
        STAX    D
        RET
INSPUT: MOV     B,A
        MOV     A,C
        CPI     SLEN
        RNC
        MOV     A,B
        STAX    D
        INX     D
        INR     C
        RET

;--- READ var[,var...]
SREAD:  CALL    GETC
        CALL    ISLET
        JC      SNERR
        SHLD    INVPTR
        CALL    NXDATA
        SHLD    INPTR
        LHLD    INVPTR
        INX     H
        MOV     A,M
        DCX     H
        CPI     '$'
        JZ      SRDS
        CALL    NUMVAR
        XCHG
        SHLD    INADDR
        XCHG
        SHLD    INVPTR
        LHLD    INPTR
        CALL    INNUM
        JC      DATERR
        PUSH    H
        LHLD    INADDR
        MOV     M,E
        INX     H
        MOV     M,D
        POP     H
        JMP     SRDNX
SRDS:   CALL    STRVAR
        XCHG
        SHLD    INADDR
        XCHG
        SHLD    INVPTR
        LHLD    INPTR
        CALL    INSTRG
SRDNX:  CALL    GETC
        CPI     ','
        JNZ     SRD2
        INX     H
SRD2:   SHLD    DATPTR
        LHLD    INVPTR
        CALL    GETC
        CPI     ','
        JNZ     STMTEND
        INX     H
        JMP     SREAD
DATERR: LHLD    INPTR
        JMP     SNERR

; NXDATA: HL = next DATA item in program text
NXDATA: LHLD    DATPTR
        MOV     A,H
        ORA     L
        JZ      ND2
        CALL    GETC
        ORA     A
        RNZ
        INX     H
        JMP     ND3
ND2:    LXI     H,PROG
ND3:    MOV     A,M
        ORA     A
        JZ      ODERR
        PUSH    H
        INX     H
        INX     H
        INX     H
ND4:    MOV     A,M
        ORA     A
        JZ      ND5
        CPI     T_DATA
        JZ      ND6
        INX     H
        JMP     ND4
ND5:    POP     H
        MOV     E,M
        MVI     D,0
        DAD     D
        JMP     ND3
ND6:    POP     D
        INX     H
        CALL    GETC
        ORA     A
        RNZ
        INX     H
        JMP     ND3

;--- LIST / LLIST [n][-[m]]
SLLIST: MVI     A,1
        STA     OUTDEV
SLIST:  LXI     D,0
        LXI     B,32767
        CALL    GETC
        CPI     '0'
        JC      SL1
        CPI     '9'+1
        JNC     SL1
        CALL    EXNUM
        MOV     B,D
        MOV     C,E
        CALL    GETC
        CPI     '-'
        JNZ     SL3
        LXI     B,32767
SL1:    CPI     '-'
        JNZ     SL3
        INX     H
        CALL    GETC
        CPI     '0'
        JC      SL3
        CPI     '9'+1
        JNC     SL3
        PUSH    D
        CALL    EXNUM
        MOV     B,D
        MOV     C,E
        POP     D
SL3:    MOV     H,B
        MOV     L,C
        SHLD    LSTEND
        CALL    FINDLN
SL4:    MOV     A,M
        ORA     A
        JZ      SLDONE
        PUSH    H
        INX     H
        MOV     E,M
        INX     H
        MOV     D,M
        INX     H
        PUSH    H
        LHLD    LSTEND
        MOV     A,L
        SUB     E
        MOV     A,H
        SBB     D
        POP     H
        JC      SLDN2
        CALL    PRLNUM
SL5:    MOV     A,M
        ORA     A
        JZ      SL7
        ORA     A
        JP      SL6
        PUSH    H
        CALL    PRTKW
        POP     H
        INX     H
        JMP     SL5
SL6:    CALL    OUTCH
        INX     H
        JMP     SL5
SL7:    CALL    CRLF
        CALL    CHKBRK
        POP     H
        MOV     E,M
        MVI     D,0
        DAD     D
        JMP     SL4
SLDN2:  POP     H
SLDONE: JMP     WARMOK

; print keyword for token in A
PRTKW:  SUI     80H
        MOV     C,A
        LXI     H,KWTAB
PKW1:   MOV     A,C
        ORA     A
        JZ      PKW3
PKW2:   MOV     A,M
        INX     H
        ORA     A
        JP      PKW2
        DCR     C
        JMP     PKW1
PKW3:   MOV     A,M
        ANI     7FH
        CALL    OUTCH
        MOV     A,M
        INX     H
        ORA     A
        JP      PKW3
        RET

;--- CSAVE ["X"] / CLOAD ["X"]   (88-ACR cassette)
GETCNM: MVI     A,' '
        STA     CSNAME
        CALL    GETC
        CPI     '"'
        RNZ
        INX     H
        MOV     A,M
        STA     CSNAME
CN1:    MOV     A,M
        ORA     A
        RZ
        INX     H
        CPI     '"'
        JNZ     CN1
        RET
SCSAVE: CALL    GETCNM
        PUSH    H
        MVI     B,32
CSV1:   XRA     A
        CALL    CASOUT
        DCR     B
        JNZ     CSV1
        MVI     A,0E6H
        CALL    CASOUT
        LDA     CSNAME
        CALL    CASOUT
        LHLD    PRGEND
        MOV     A,L
        SUI     LOW PROG
        MOV     E,A
        MOV     A,H
        SBI     HIGH PROG
        MOV     D,A
        INX     D
        MOV     A,E
        CALL    CASOUT
        MOV     A,D
        CALL    CASOUT
        LXI     H,PROG
        MVI     C,0
CSV2:   MOV     A,M
        CALL    CASOUT
        ADD     C
        MOV     C,A
        INX     H
        DCX     D
        MOV     A,D
        ORA     E
        JNZ     CSV2
        MOV     A,C
        CALL    CASOUT
        MVI     B,16
CSV3:   XRA     A
        CALL    CASOUT
        DCR     B
        JNZ     CSV3
        POP     H
        JMP     STMTEND
SCLOAD: CALL    GETCNM
CL1:    CALL    CASIN
        CPI     0E6H
        JNZ     CL1
        CALL    CASIN
        MOV     B,A
        LDA     CSNAME
        CPI     ' '
        JZ      CL2
        CMP     B
        JNZ     CL1
CL2:    CALL    CASIN
        MOV     E,A
        CALL    CASIN
        MOV     D,A
        LXI     H,PROG
        DAD     D
        CALL    CHKLIM
        LXI     H,PROG
        MVI     C,0
CL3:    CALL    CASIN
        MOV     M,A
        ADD     C
        MOV     C,A
        INX     H
        DCX     D
        MOV     A,D
        ORA     E
        JNZ     CL3
        CALL    CASIN
        CMP     C
        JNZ     CLBAD
        DCX     H
        SHLD    PRGEND
        CALL    CLEARV
        JMP     WARMOK
CLBAD:  CALL    DONEW
        JMP     TPERR
CASOUT: PUSH    PSW
CAO1:   CALL    CHKBRK
        IN      CASS
        ANI     80H
        JNZ     CAO1
        POP     PSW
        OUT     CASD
        RET
CASIN:  CALL    CHKBRK
        IN      CASS
        RRC
        JC      CASIN
        IN      CASD
        RET

;-----------------------------------------------------------------------
; Program storage
;-----------------------------------------------------------------------
DONEW:  LXI     H,PROG
        MVI     M,0
        SHLD    PRGEND
CLEARV: LXI     H,VARS
        MVI     B,52
CV0:    MVI     M,0
        INX     H
        DCR     B
        JNZ     CV0
        LXI     H,SVARS
        LXI     D,SSIZ
        MVI     B,26
CV1:    MVI     M,0
        DAD     D
        DCR     B
        JNZ     CV1
        LXI     H,ARRTAB
        MVI     B,104
CV2:    MVI     M,0
        INX     H
        DCR     B
        JNZ     CV2
        LHLD    PRGEND
        INX     H
        SHLD    ARRTOP
        LXI     H,0
        SHLD    DATPTR
        XRA     A
        STA     CSN
        LXI     H,CSTACK
        SHLD    CSP
        RET

; FINDLN: DE = line number -> HL = first line >= DE, Z if exact
FINDLN: LXI     H,PROG
FL1:    MOV     A,M
        ORA     A
        JZ      FLNF
        INX     H
        MOV     C,M
        INX     H
        MOV     B,M
        DCX     H
        DCX     H
        MOV     A,C
        SUB     E
        MOV     A,B
        SBB     D
        JNC     FLGE
        MOV     A,M
        ADD     L
        MOV     L,A
        JNC     FL1
        INR     H
        JMP     FL1
FLGE:   MOV     A,C
        CMP     E
        RNZ
        MOV     A,B
        CMP     D
        RET
FLNF:   INR     A
        RET

; DELLN: delete line at HL
DELLN:  MOV     C,M
        MVI     B,0
        PUSH    H
        DAD     B
        XCHG
        LHLD    PRGEND
        MOV     A,L
        SUB     E
        MOV     C,A
        MOV     A,H
        SBB     D
        MOV     B,A
        INX     B
        POP     H
DLL1:   LDAX    D
        MOV     M,A
        INX     D
        INX     H
        DCX     B
        MOV     A,B
        ORA     C
        JNZ     DLL1
        DCX     H
        SHLD    PRGEND
        RET

; INSLN: insert line LINNUM with text at TXTSRC before HL
INSLN:  PUSH    H
        LHLD    TXTSRC
        MVI     C,4
INL1:   MOV     A,M
        ORA     A
        JZ      INL2
        INR     C
        INX     H
        JMP     INL1
INL2:   MOV     A,C
        STA     INSN
        LHLD    PRGEND
        MVI     B,0
        DAD     B
        CALL    CHKLIM
        XCHG                    ; DE = new end
        LHLD    PRGEND          ; HL = old end
        POP     B               ; BC = position
        PUSH    B
INL3:   MOV     A,M
        STAX    D
        MOV     A,L
        CMP     C
        JNZ     INL4
        MOV     A,H
        CMP     B
        JZ      INL5
INL4:   DCX     H
        DCX     D
        JMP     INL3
INL5:   LHLD    PRGEND
        LDA     INSN
        MOV     C,A
        MVI     B,0
        DAD     B
        SHLD    PRGEND
        POP     H
        LDA     INSN
        MOV     M,A
        INX     H
        XCHG
        LHLD    LINNUM
        XCHG
        MOV     M,E
        INX     H
        MOV     M,D
        INX     H
        XCHG
        LHLD    TXTSRC
INL6:   MOV     A,M
        STAX    D
        INX     H
        INX     D
        ORA     A
        JNZ     INL6
        RET

; CHKLIM: error if HL >= STKLIM
CHKLIM: PUSH    D
        XCHG
        LHLD    STKLIM
        MOV     A,E
        SUB     L
        MOV     A,D
        SBB     H
        XCHG
        POP     D
        RC
        JMP     OMERR

;-----------------------------------------------------------------------
; Tokenizer
;-----------------------------------------------------------------------
CRUNCH: PUSH    H
        LXI     H,TBUF
        SHLD    CRDST
        POP     H
CR1:    MOV     A,M
        CALL    UPCASE
        MOV     M,A
        ORA     A
        JZ      CREND
        CPI     '"'
        JZ      CRQ
        CPI     '?'
        JNZ     CR2
        INX     H
        MVI     A,T_PRINT
        JMP     CRPUT
CR2:    CPI     'A'
        JC      CRCHR
        CPI     'Z'+1
        JNC     CRCHR
        CALL    KWMATCH
        JZ      CRLET
        CALL    CRPUT1
        CPI     T_REM
        JZ      CRREST
        CPI     T_DATA
        JZ      CRREST
        JMP     CR1
CRLET:  MOV     A,M
CRCHR:  INX     H
CRPUT:  CALL    CRPUT1
        JMP     CR1
CRQ:    CALL    CRPUT1
        INX     H
CRQ1:   MOV     A,M
        ORA     A
        JZ      CREND
        INX     H
        CALL    CRPUT1
        CPI     '"'
        JNZ     CRQ1
        JMP     CR1
CRREST: MOV     A,M
        ORA     A
        JZ      CREND
        INX     H
        CALL    CRPUT1
        JMP     CRREST
CREND:  XRA     A
        CALL    CRPUT1
        LXI     H,TBUF
        RET
CRPUT1: PUSH    H
        LHLD    CRDST
        MOV     M,A
        INX     H
        SHLD    CRDST
        POP     H
        RET

; KWMATCH: HL -> text.  NZ + A=token + HL advanced if a keyword matches.
KWMATCH: LXI    D,KWTAB
        MVI     C,80H
KWM1:   LDAX    D
        ORA     A
        RZ
        PUSH    H
KWM2:   LDAX    D
        ANI     7FH
        CMP     M
        JNZ     KWM4
        LDAX    D
        INX     D
        INX     H
        ORA     A
        JP      KWM2
        POP     D
        MOV     A,C
        ORA     A
        RET
KWM4:   POP     H
KWM5:   LDAX    D
        INX     D
        ORA     A
        JP      KWM5
        INR     C
        JMP     KWM1

UPCASE: CPI     'a'
        RC
        CPI     'z'+1
        RNC
        SUI     20H
        RET

KWTAB:  DB      'PRIN','T'+80H
        DB      'INPU','T'+80H
        DB      'LE','T'+80H
        DB      'I','F'+80H
        DB      'THE','N'+80H
        DB      'GOT','O'+80H
        DB      'GOSU','B'+80H
        DB      'RETUR','N'+80H
        DB      'FO','R'+80H
        DB      'T','O'+80H
        DB      'STE','P'+80H
        DB      'NEX','T'+80H
        DB      'RE','M'+80H
        DB      'EN','D'+80H
        DB      'STO','P'+80H
        DB      'DI','M'+80H
        DB      'REA','D'+80H
        DB      'DAT','A'+80H
        DB      'RESTOR','E'+80H
        DB      'POK','E'+80H
        DB      'OU','T'+80H
        DB      'CL','S'+80H
        DB      'LPRIN','T'+80H
        DB      'O','N'+80H
        DB      'LIS','T'+80H
        DB      'RU','N'+80H
        DB      'NE','W'+80H
        DB      'CLEA','R'+80H
        DB      'LLIS','T'+80H
        DB      'CSAV','E'+80H
        DB      'CLOA','D'+80H
        DB      'WAI','T'+80H
        DB      'AB','S'+80H
        DB      'SG','N'+80H
        DB      'RN','D'+80H
        DB      'PEE','K'+80H
        DB      'IN','P'+80H
        DB      'LE','N'+80H
        DB      'AS','C'+80H
        DB      'VA','L'+80H
        DB      'FR','E'+80H
        DB      'US','R'+80H
        DB      'CHR','$'+80H
        DB      'STR','$'+80H
        DB      'LEFT','$'+80H
        DB      'RIGHT','$'+80H
        DB      'MID','$'+80H
        DB      'TA','B'+80H
        DB      'NO','T'+80H
        DB      'AN','D'+80H
        DB      'O','R'+80H
        DB      'MO','D'+80H
        DB      'INKEY','$'+80H
        DB      0

;-----------------------------------------------------------------------
; Expressions (value in DE, text pointer in HL)
;-----------------------------------------------------------------------
EXPR:   CALL    EXAND
EXOR1:  CALL    GETC
        CPI     T_OR
        RNZ
        INX     H
        PUSH    D
        CALL    EXAND
        POP     B
        MOV     A,C
        ORA     E
        MOV     E,A
        MOV     A,B
        ORA     D
        MOV     D,A
        JMP     EXOR1

EXAND:  CALL    EXNOT
EXAN1:  CALL    GETC
        CPI     T_AND
        RNZ
        INX     H
        PUSH    D
        CALL    EXNOT
        POP     B
        MOV     A,C
        ANA     E
        MOV     E,A
        MOV     A,B
        ANA     D
        MOV     D,A
        JMP     EXAN1

EXNOT:  CALL    GETC
        CPI     T_NOT
        JNZ     EXREL
        INX     H
        CALL    EXNOT
        MOV     A,E
        CMA
        MOV     E,A
        MOV     A,D
        CMA
        MOV     D,A
        RET

EXREL:  CALL    ISSTR
        JZ      STRREL
        CALL    EXADD
        CALL    RELOP
        RZ
        PUSH    B
        PUSH    D
        CALL    EXADD
        XTHL
        CALL    SCMP
RELRES: MVI     A,1
        JC      RR2
        MVI     A,2
        JZ      RR2
        MVI     A,4
RR2:    POP     H
        POP     B
        ANA     B
        LXI     D,0
        RZ
        DCX     D
        RET
STRREL: CALL    SALLOC
        CALL    SEXPR
        PUSH    D
        CALL    RELOP
        JZ      TMERR
        POP     D
        PUSH    B
        PUSH    D
        CALL    SALLOC
        CALL    SEXPR
        XTHL
        CALL    STRCMP
        JMP     RELRES

RELOP:  MVI     B,0
RLP1:   CALL    GETC
        CPI     '<'
        JNZ     RLP2
        MVI     A,1
        JMP     RLP4
RLP2:   CPI     '='
        JNZ     RLP3
        MVI     A,2
        JMP     RLP4
RLP3:   CPI     '>'
        JNZ     RLP5
        MVI     A,4
RLP4:   ORA     B
        MOV     B,A
        INX     H
        JMP     RLP1
RLP5:   MOV     A,B
        ORA     A
        RET

EXADD:  CALL    EXMUL
EXA1:   CALL    GETC
        CPI     '+'
        JZ      EXA2
        CPI     '-'
        RNZ
EXA2:   INX     H
        PUSH    PSW
        PUSH    D
        CALL    EXMUL
        POP     B
        POP     PSW
        CPI     '+'
        JZ      EXA3
        MOV     A,C
        SUB     E
        MOV     E,A
        MOV     A,B
        SBB     D
        MOV     D,A
        JMP     EXA1
EXA3:   MOV     A,C
        ADD     E
        MOV     E,A
        MOV     A,B
        ADC     D
        MOV     D,A
        JMP     EXA1

EXMUL:  CALL    EXUNA
EXM1:   CALL    GETC
        CPI     '*'
        JZ      EXM2
        CPI     '/'
        JZ      EXM2
        CPI     T_MOD
        RNZ
EXM2:   INX     H
        PUSH    PSW
        PUSH    D
        CALL    EXUNA
        POP     B
        POP     PSW
        PUSH    H
        CPI     '*'
        JZ      EXM3
        CPI     '/'
        JZ      EXM4
        CALL    SDIV
        XCHG
        POP     H
        JMP     EXM1
EXM4:   CALL    SDIV
        MOV     D,B
        MOV     E,C
        POP     H
        JMP     EXM1
EXM3:   CALL    SMUL
        POP     H
        JMP     EXM1

EXUNA:  CALL    GETC
        CPI     '-'
        JNZ     EXU1
        INX     H
        CALL    EXUNA
NEGDE:  XRA     A
        SUB     E
        MOV     E,A
        MVI     A,0
        SBB     D
        MOV     D,A
        RET
EXU1:   CPI     '+'
        JNZ     EXPRIM
        INX     H
        JMP     EXUNA

EXPRIM: CALL    GETC
        CPI     '('
        JZ      EXPAR
        CPI     '0'
        JC      EXP1
        CPI     '9'+1
        JC      EXNUM
EXP1:   CPI     '&'
        JZ      EXHEX
        CPI     T_ABS
        JC      EXP2
        CPI     T_USR+1
        JC      EXFUNC
EXP2:   CALL    ISLET
        JC      SNERR
        INX     H
        MOV     A,M
        DCX     H
        CPI     '$'
        JZ      TMERR
        CALL    NUMVAR
        XCHG
        MOV     A,M
        INX     H
        MOV     H,M
        MOV     L,A
        XCHG
        RET
EXPAR:  INX     H
        CALL    EXPR
        CALL    EXPECT
        DB      ')'
        RET

; decimal constant at HL -> DE
EXNUM:  LXI     D,0
EN1:    MOV     A,M
        CPI     '0'
        RC
        CPI     '9'+1
        RNC
        PUSH    H
        MOV     H,D
        MOV     L,E
        DAD     H
        DAD     H
        DAD     D
        DAD     H
        SUI     '0'
        MOV     E,A
        MVI     D,0
        DAD     D
        XCHG
        POP     H
        INX     H
        JMP     EN1

; &Hxxxx or &Oooo
EXHEX:  INX     H
        MOV     A,M
        INX     H
        LXI     D,0
        CPI     'O'
        JZ      EXOCT
        CPI     'H'
        JNZ     SNERR
EH1:    MOV     A,M
        CALL    HEXDIG
        RC
        XCHG
        DAD     H
        DAD     H
        DAD     H
        DAD     H
        ORA     L
        MOV     L,A
        XCHG
        INX     H
        JMP     EH1
EXOCT:  MOV     A,M
        SUI     '0'
        RC
        CPI     8
        CMC
        RC
        XCHG
        DAD     H
        DAD     H
        DAD     H
        ORA     L
        MOV     L,A
        XCHG
        INX     H
        JMP     EXOCT
HEXDIG: SUI     '0'
        RC
        CPI     10
        CMC
        RNC
        SUI     7
        CPI     10
        RC
        CPI     16
        CMC
        RET

; numeric variable or array element at HL -> DE = address
NUMVAR: CALL    GETC
        CALL    ISLET
        JC      SNERR
        SUI     'A'
        INX     H
        PUSH    PSW
        MOV     A,M
        CPI     '('
        JZ      NV2
        POP     PSW
        PUSH    H
        CALL    VADDRA
        XCHG
        POP     H
        RET
NV2:    INX     H
        CALL    EXPR
        CALL    EXPECT
        DB      ')'
        POP     PSW
        PUSH    H
        CALL    ARRADR
        POP     H
        RET

; ARRADR: A = array letter index, DE = subscript -> DE = element address
ARRADR: PUSH    D
        ADD     A
        ADD     A
        MOV     E,A
        MVI     D,0
        LXI     H,ARRTAB
        DAD     D
        MOV     A,M
        INX     H
        ORA     M
        DCX     H
        JNZ     AA1
        PUSH    H
        LXI     D,11
        CALL    DIMARR
        POP     H
AA1:    MOV     E,M
        INX     H
        MOV     D,M
        INX     H
        MOV     C,M
        INX     H
        MOV     B,M
        POP     H
        MOV     A,L
        SUB     C
        MOV     A,H
        SBB     B
        JNC     BSERR
        DAD     H
        DAD     D
        XCHG
        RET

VADDRA: ADD     A
        MOV     L,A
        MVI     H,0
        PUSH    D
        LXI     D,VARS
        DAD     D
        POP     D
        RET

; X$ at HL -> DE = address of string variable
STRVAR: CALL    GETC
        SUI     'A'
        INX     H
        INX     H
        PUSH    H
        MOV     L,A
        MVI     H,0
        DAD     H
        DAD     H
        DAD     H
        DAD     H
        DAD     H
        DAD     H
        LXI     D,SVARS
        DAD     D
        XCHG
        POP     H
        RET

; numeric functions
EXFUNC: INX     H
        SUI     T_ABS
        ADD     A
        MOV     C,A
        MVI     B,0
        PUSH    H
        LXI     H,FNTAB
        DAD     B
        MOV     A,M
        INX     H
        MOV     H,M
        MOV     L,A
        XTHL
        RET
FNTAB:  DW      FABS,FSGN,FRND,FPEEK,FINP,FLEN,FASC,FVAL,FFRE,FUSR

FABS:   CALL    PAREXP
        MOV     A,D
        ORA     A
        RP
        JMP     NEGDE
FSGN:   CALL    PAREXP
        MOV     A,D
        ORA     A
        JM      FSG1
        ORA     E
        RZ
        LXI     D,1
        RET
FSG1:   LXI     D,-1
        RET
FRND:   CALL    PAREXP
        PUSH    H
        PUSH    D
        CALL    RAND16
        POP     D
        MOV     A,D
        ORA     E
        JZ      FRN0
        MOV     A,D
        ORA     A
        JM      FCERR
        MOV     B,H
        MOV     C,L
        CALL    UDIV
        INX     H
FRN0:   XCHG
        POP     H
        RET
FPEEK:  CALL    PAREXP
        LDAX    D
        MOV     E,A
        MVI     D,0
        RET
FINP:   CALL    PAREXP
        MOV     A,E
        STA     IOCODE+1
        MVI     A,0DBH
        STA     IOCODE
        MVI     A,0C9H
        STA     IOCODE+2
        CALL    IOCODE
        MOV     E,A
        MVI     D,0
        RET
FLEN:   CALL    SPAREN
        LDAX    D
        MOV     E,A
        MVI     D,0
        RET
FASC:   CALL    SPAREN
        LDAX    D
        ORA     A
        JZ      FAS1
        INX     D
        LDAX    D
FAS1:   MOV     E,A
        MVI     D,0
        RET
FVAL:   CALL    SPAREN
        PUSH    H
        XCHG
        MOV     E,M
        MVI     D,0
        PUSH    H
        DAD     D
        INX     H
        MVI     M,0
        POP     H
        INX     H
        CALL    INNUM0
        JNC     FV1
        LXI     D,0
FV1:    POP     H
        RET
FFRE:   CALL    PAREXP
        PUSH    H
        LHLD    ARRTOP
        XCHG
        LHLD    STKLIM
        MOV     A,L
        SUB     E
        MOV     E,A
        MOV     A,H
        SBB     D
        MOV     D,A
        JP      FF1
        LXI     D,32767
FF1:    POP     H
        RET
FUSR:   CALL    EXPECT
        DB      '('
        CALL    EXPR
        PUSH    D
        LXI     D,0
        CALL    GETC
        CPI     ','
        JNZ     FU1
        INX     H
        CALL    EXPR
FU1:    CALL    EXPECT
        DB      ')'
        POP     B
        PUSH    H
        LXI     H,FURET
        PUSH    H
        PUSH    B
        XCHG
        RET
FURET:  XCHG
        POP     H
        RET

PAREXP: CALL    EXPECT
        DB      '('
        CALL    EXPR
        CALL    EXPECT
        DB      ')'
        RET
SPAREN: CALL    EXPECT
        DB      '('
        CALL    SALLOC
        CALL    SEXPR
        CALL    EXPECT
        DB      ')'
        RET

;-----------------------------------------------------------------------
; Strings (len-prefixed buffers; DE = destination, preserved)
;-----------------------------------------------------------------------
ISSTR:  CALL    GETC
        CPI     '"'
        RZ
        CPI     T_INKEY
        RZ
        CPI     T_CHRS
        JC      ISS1
        CPI     T_MIDS+1
        JC      ISSY
ISS1:   CPI     'A'
        JC      ISSN
        CPI     'Z'+1
        JNC     ISSN
        INX     H
        MOV     A,M
        DCX     H
        CPI     '$'
        RET
ISSY:   XRA     A
        RET
ISSN:   ORI     0FFH
        RET

SEXPR:  CALL    SPRIM
SEX1:   CALL    GETC
        CPI     '+'
        RNZ
        INX     H
        PUSH    D
        CALL    SALLOC
        CALL    SPRIM
        XTHL
        CALL    SAPPND
        MOV     D,H
        MOV     E,L
        POP     H
        CALL    SFREE1
        JMP     SEX1

SPRIM:  CALL    GETC
        CPI     '"'
        JZ      SPLIT
        CPI     T_CHRS
        JZ      SPCHR
        CPI     T_STRS
        JZ      SPSTR
        CPI     T_LEFTS
        JZ      SPLEFT
        CPI     T_RIGHTS
        JZ      SPRGHT
        CPI     T_MIDS
        JZ      SPMID
        CPI     T_INKEY
        JZ      SPINK
        CALL    ISLET
        JC      TMERR
        INX     H
        MOV     A,M
        DCX     H
        CPI     '$'
        JNZ     TMERR
        PUSH    D
        CALL    STRVAR
        XTHL
        XCHG
        PUSH    D
        CALL    SCOPY
        POP     D
        POP     H
        RET
SPLIT:  INX     H
        PUSH    D
        INX     D
        MVI     C,0
SPL1:   MOV     A,M
        ORA     A
        JZ      SPL3
        INX     H
        CPI     '"'
        JZ      SPL3
        MOV     B,A
        MOV     A,C
        CPI     SLEN
        JNC     SPL1
        MOV     A,B
        STAX    D
        INX     D
        INR     C
        JMP     SPL1
SPL3:   POP     D
        MOV     A,C
        STAX    D
        RET
SPCHR:  INX     H
        PUSH    D
        CALL    PAREXP
        MOV     A,E
        POP     D
        XCHG
        MVI     M,1
        INX     H
        MOV     M,A
        DCX     H
        XCHG
        RET
SPSTR:  INX     H
        PUSH    D
        CALL    PAREXP
        XTHL
        CALL    CVTNUM
        PUSH    H
        XCHG
        LXI     H,NUMB
        CALL    SCOPY
        POP     H
        MOV     D,H
        MOV     E,L
        POP     H
        RET
SPLEFT: CALL    SFARG
        XTHL
        CMP     M
        JC      SPLF1
        MOV     A,M
SPLF1:  MOV     C,A
        MVI     B,0
        CALL    SSUB
        XCHG
        POP     H
        RET
SPRGHT: CALL    SFARG
        XTHL
        CMP     M
        JC      SPRT1
        MOV     A,M
SPRT1:  MOV     C,A
        MOV     A,M
        SUB     C
        MOV     B,A
        CALL    SSUB
        XCHG
        POP     H
        RET
; SFARG: "(" sexpr "," expr ")" ; leaves dest on the caller's stack, A = n
SFARG:  INX     H
        CALL    EXPECT
        DB      '('
        CALL    SEXPR
        XTHL                    ; HL = return, stack = text
        XCHG                    ; HL = dest, DE = return
        XTHL                    ; HL = text, stack = dest
        PUSH    D               ; stack = return, dest
        CALL    EXPECT
        DB      ','
        CALL    EXPR
        CALL    EXPECT
        DB      ')'
        JMP     CLAMP8
SPMID:  INX     H
        CALL    EXPECT
        DB      '('
        CALL    SEXPR
        PUSH    D
        CALL    EXPECT
        DB      ','
        CALL    EXPR
        CALL    CLAMP8
        ORA     A
        JZ      FCERR
        DCR     A
        PUSH    PSW
        MVI     A,255
        STA     MIDCNT
        CALL    GETC
        CPI     ','
        JNZ     SPM1
        INX     H
        CALL    EXPR
        CALL    CLAMP8
        STA     MIDCNT
SPM1:   CALL    EXPECT
        DB      ')'
        POP     PSW
        XTHL
        MOV     B,A
        MOV     A,M
        SUB     B
        JC      SPM2
        MOV     C,A
        LDA     MIDCNT
        CMP     C
        JNC     SPM3
        MOV     C,A
SPM3:   CALL    SSUB
        XCHG
        POP     H
        RET
SPM2:   MVI     M,0
        XCHG
        POP     H
        RET
SPINK:  INX     H
        PUSH    H
        CALL    INKEY
        XCHG
        ORA     A
        JZ      SPK1
        MVI     M,1
        INX     H
        MOV     M,A
        DCX     H
        JMP     SPK2
SPK1:   MVI     M,0
SPK2:   XCHG
        POP     H
        RET

CLAMP8: MOV     A,D
        ORA     A
        JM      FCERR
        MOV     A,E
        RZ
        MVI     A,255
        RET

; SSUB: HL = string, B = start (0-based), C = count -> substring in place
SSUB:   MOV     M,C
        PUSH    H
        INX     H
        MOV     D,H
        MOV     E,L
        MOV     A,L
        ADD     B
        MOV     L,A
        JNC     SSB1
        INR     H
SSB1:   MOV     A,C
        ORA     A
        JZ      SSB3
SSB2:   MOV     A,M
        STAX    D
        INX     H
        INX     D
        DCR     C
        JNZ     SSB2
SSB3:   POP     H
        RET

; SAPPND: HL = dest += DE (string)
SAPPND: PUSH    H
        MOV     C,M
        INX     H
        MVI     B,0
        DAD     B
        LDAX    D
        MOV     B,A
        INX     D
SAP1:   MOV     A,B
        ORA     A
        JZ      SAP2
        MOV     A,C
        CPI     SLEN
        JNC     SAP2
        LDAX    D
        MOV     M,A
        INX     H
        INX     D
        INR     C
        DCR     B
        JMP     SAP1
SAP2:   POP     H
        MOV     M,C
        RET

; SCOPY: copy string HL -> DE
SCOPY:  MOV     C,M
        INR     C
SCP1:   MOV     A,M
        STAX    D
        INX     H
        INX     D
        DCR     C
        JNZ     SCP1
        RET

; STRCMP: HL = s1, DE = s2 -> Z equal, CY s1 < s2
STRCMP: MOV     B,M
        LDAX    D
        MOV     C,A
        INX     H
        INX     D
SC1:    MOV     A,B
        ORA     A
        JZ      SC3
        MOV     A,C
        ORA     A
        JZ      SC4
        MOV     A,M
        XCHG
        CMP     M
        XCHG
        RNZ
        INX     H
        INX     D
        DCR     B
        DCR     C
        JMP     SC1
SC3:    MOV     A,C
        ORA     A
        RZ
        STC
        RET
SC4:    MVI     A,1
        ORA     A
        RET

SALLOC: PUSH    H
        LHLD    STRSP
        PUSH    H
        LXI     D,SSIZ
        DAD     D
        XCHG
        LXI     H,STREND
        MOV     A,L
        SUB     E
        MOV     A,H
        SBB     D
        JC      STERR
        XCHG
        SHLD    STRSP
        POP     D
        POP     H
        XRA     A
        STAX    D
        RET
SFREE1: PUSH    H
        PUSH    D
        LHLD    STRSP
        LXI     D,-SSIZ
        DAD     D
        SHLD    STRSP
        POP     D
        POP     H
        RET

INKEY:  LDA     KEYBUF
        ORA     A
        JZ      IK1
        PUSH    PSW
        XRA     A
        STA     KEYBUF
        POP     PSW
        RET
IK1:    CALL    CONST
        RZ
        CALL    CONIN
        CPI     3
        JZ      BREAK
        RET

;-----------------------------------------------------------------------
; Arithmetic
;-----------------------------------------------------------------------
; SCMP: signed compare HL : DE -> Z equal, CY HL < DE
SCMP:   PUSH    B
        MOV     A,D
        XRI     80H
        MOV     B,A
        MOV     A,H
        XRI     80H
        CMP     B
        JNZ     SCMPX
        MOV     A,L
        CMP     E
SCMPX:  POP     B
        RET

; SADD: HL = HL + BC, CY = signed overflow
SADD:   MOV     A,H
        XRA     B
        JM      SADD2
        MOV     A,H
        DAD     B
        XRA     H
        RAL
        RET
SADD2:  DAD     B
        ORA     A
        RET

; SMUL: DE = BC * DE (low 16 bits)
SMUL:   LXI     H,0
        MVI     A,16
SM1:    DAD     H
        PUSH    PSW
        MOV     A,C
        ADD     A
        MOV     C,A
        MOV     A,B
        ADC     A
        MOV     B,A
        JNC     SM2
        DAD     D
SM2:    POP     PSW
        DCR     A
        JNZ     SM1
        XCHG
        RET

; SDIV: BC = BC / DE (signed), HL = remainder
SDIV:   MOV     A,D
        ORA     E
        JZ      DZERR
        MOV     A,B
        XRA     D
        PUSH    PSW
        MOV     A,B
        PUSH    PSW
        ORA     A
        JP      SD1
        XRA     A
        SUB     C
        MOV     C,A
        MVI     A,0
        SBB     B
        MOV     B,A
SD1:    MOV     A,D
        ORA     A
        JP      SD2
        CALL    NEGDE
SD2:    CALL    UDIV
        POP     PSW
        ORA     A
        JP      SD3
        XRA     A
        SUB     L
        MOV     L,A
        MVI     A,0
        SBB     H
        MOV     H,A
SD3:    POP     PSW
        ORA     A
        RP
        XRA     A
        SUB     C
        MOV     C,A
        MVI     A,0
        SBB     B
        MOV     B,A
        RET

; UDIV: BC = BC / DE (unsigned), HL = remainder
UDIV:   LXI     H,0
        MVI     A,16
UD1:    PUSH    PSW
        MOV     A,C
        ADD     A
        MOV     C,A
        MOV     A,B
        ADC     A
        MOV     B,A
        MOV     A,L
        ADC     A
        MOV     L,A
        MOV     A,H
        ADC     A
        MOV     H,A
        MOV     A,H
        CMP     D
        JC      UD3
        JNZ     UD2
        MOV     A,L
        CMP     E
        JC      UD3
UD2:    MOV     A,L
        SUB     E
        MOV     L,A
        MOV     A,H
        SBB     D
        MOV     H,A
        INR     C
UD3:    POP     PSW
        DCR     A
        JNZ     UD1
        RET

; RAND16: xorshift -> HL = 0..32767
RAND16: LHLD    SEED
        MOV     A,H
        RAR
        MOV     A,L
        RAR
        XRA     H
        MOV     H,A
        MOV     A,L
        RAR
        MOV     A,H
        RAR
        XRA     L
        MOV     L,A
        XRA     H
        MOV     H,A
        SHLD    SEED
        MOV     A,H
        ANI     7FH
        MOV     H,A
        RET

;-----------------------------------------------------------------------
; Output
;-----------------------------------------------------------------------
; CVTNUM: DE (signed) -> NUMB = [len][sign/space][digits]
CVTNUM: PUSH    H
        PUSH    B
        PUSH    D
        MOV     A,D
        ORA     A
        MVI     A,' '
        JP      CVN1
        CALL    NEGDE
        MVI     A,'-'
CVN1:   STA     NUMB+1
        JMP     CVN1B
CVTUNS: PUSH    H               ; unsigned version
        PUSH    B
        PUSH    D
        MVI     A,' '
        STA     NUMB+1
CVN1B:
        LXI     H,NUMB+7
        SHLD    CVPTR
        MVI     A,1
        STA     NUMB
CVN2:   MOV     B,D
        MOV     C,E
        LXI     D,10
        CALL    UDIV
        MOV     A,L
        ADI     '0'
        LHLD    CVPTR
        MOV     M,A
        DCX     H
        SHLD    CVPTR
        LDA     NUMB
        INR     A
        STA     NUMB
        MOV     D,B
        MOV     E,C
        MOV     A,D
        ORA     E
        JNZ     CVN2
        LDA     NUMB
        DCR     A
        MOV     C,A
        LHLD    CVPTR
        INX     H
        LXI     D,NUMB+2
CVN3:   MOV     A,M
        STAX    D
        INX     H
        INX     D
        DCR     C
        JNZ     CVN3
        POP     D
        POP     B
        POP     H
        RET

PRNUM:  CALL    CVTNUM
        LXI     H,NUMB
        CALL    PRSBUF
        MVI     A,' '
        JMP     OUTCH
PRUNUM: PUSH    H
        PUSH    B
        CALL    CVTUNS
        JMP     PRL0
PRLNUM: PUSH    H
        PUSH    B
        CALL    CVTNUM
PRL0:
        LDA     NUMB
        DCR     A
        MOV     C,A
        LXI     H,NUMB+2
PRL1:   MOV     A,M
        CALL    OUTCH
        INX     H
        DCR     C
        JNZ     PRL1
        POP     B
        POP     H
        RET

PRSBUF: MOV     C,M
        INX     H
PSB1:   MOV     A,C
        ORA     A
        RZ
        MOV     A,M
        CALL    OUTCH
        INX     H
        DCR     C
        JMP     PSB1

PRMSG:  MOV     A,M
        ORA     A
        RZ
        CALL    OUTCH
        INX     H
        JMP     PRMSG

CRLFC:  LDA     OUTCOL
        ORA     A
        RZ
CRLF:   MVI     A,CR
        CALL    OUTCH
        MVI     A,LF
        JMP     OUTCH

; OUTCH: character to console or printer, tracks column. Preserves all.
OUTCH:  PUSH    PSW
        CPI     CR
        JNZ     OC1
        XRA     A
        STA     OUTCOL
        JMP     OC3
OC1:    CPI     08H
        JNZ     OC2
        LDA     OUTCOL
        ORA     A
        JZ      OC3
        DCR     A
        STA     OUTCOL
        JMP     OC3
OC2:    CPI     ' '
        JC      OC3
        LDA     OUTCOL
        INR     A
        STA     OUTCOL
OC3:    LDA     OUTDEV
        ORA     A
        JNZ     OC4
        POP     PSW
        JMP     CONOUT
OC4:    POP     PSW
LPTOUT: PUSH    PSW
LP1:    IN      LPTS
        ANI     01H
        JZ      LP1
        POP     PSW
        OUT     LPTD
        RET

;-----------------------------------------------------------------------
; Input
;-----------------------------------------------------------------------
GETLINE: LXI    H,LBUF
        MVI     B,0
GL1:    CALL    GETKEY
        CPI     CR
        JZ      GLEND
        CPI     LF
        JZ      GL1
        ORA     A
        JZ      GL1
        CPI     08H
        JZ      GLBS
        CPI     7FH
        JZ      GLRUB
        CPI     15H
        JZ      GLKILL
        CPI     03H
        JZ      GLCTC
        CPI     ' '
        JC      GL1
        MOV     C,A
        MOV     A,B
        CPI     79
        JNC     GLFULL
        MOV     A,C
        MOV     M,A
        INX     H
        INR     B
        CALL    OUTCH
        JMP     GL1
GLFULL: MVI     A,07H
        CALL    OUTCH
        JMP     GL1
GLBS:   MOV     A,B
        ORA     A
        JZ      GL1
        DCX     H
        DCR     B
        MVI     A,08H
        CALL    OUTCH
        MVI     A,' '
        CALL    OUTCH
        MVI     A,08H
        CALL    OUTCH
        JMP     GL1
GLRUB:  MOV     A,B
        ORA     A
        JZ      GL1
        DCX     H
        DCR     B
        MVI     A,'_'
        CALL    OUTCH
        JMP     GL1
GLCTC:  LHLD    CURLP           ; Ctrl-C: break a running program,
        MOV     A,H             ; or just cancel the line in direct mode
        ORA     L
        JNZ     BREAK
GLKILL: LXI     H,MKILL
        CALL    PRMSG
        JMP     GETLINE
GLEND:  MVI     M,0
        CALL    CRLF
        LXI     H,LBUF
        RET

GETKEY: LDA     KEYBUF
        ORA     A
        JZ      GK1
        PUSH    PSW
        XRA     A
        STA     KEYBUF
        POP     PSW
        RET
GK1:    PUSH    H
GK2:    LHLD    SEED
        INX     H
        MOV     A,H
        ORA     L
        JNZ     GK3
        INX     H
GK3:    SHLD    SEED
        CALL    CONST
        JZ      GK2
        POP     H
        JMP     CONIN

CHKBRK: LDA     KEYBUF
        ORA     A
        RNZ
        CALL    CONST
        RZ
        CALL    CONIN
        CPI     03H
        JZ      BREAK
        STA     KEYBUF
        RET

; console vectors (patched at cold start for the 88-SIO)
CONST:  JMP     CST2
CONIN:  JMP     CIN2
CONOUT: JMP     COUT2
CST2:   IN      ACIAS
        ANI     01H
        RET
CIN2:   IN      ACIAS
        RRC
        JNC     CIN2
        IN      ACIAD
        ANI     7FH
        RET
COUT2:  PUSH    PSW
CO2:    IN      ACIAS
        ANI     02H
        JZ      CO2
        POP     PSW
        OUT     ACIAD
        RET
CSTS:   IN      SIOS
        CMA
        ANI     01H
        RET
CINS:   IN      SIOS
        RRC
        JC      CINS
        IN      SIOD
        ANI     7FH
        RET
COUTS:  PUSH    PSW
COS1:   IN      SIOS
        ANI     80H
        JNZ     COS1
        POP     PSW
        OUT     SIOD
        RET

;-----------------------------------------------------------------------
; Text helpers
;-----------------------------------------------------------------------
GETC:   MOV     A,M
        CPI     ' '
        RNZ
        INX     H
        JMP     GETC

ISLET:  CPI     'A'
        RC
        CPI     'Z'+1
        CMC
        RET

; EXPECT: CALL EXPECT / DB c   (clobbers A,B)
EXPECT: XTHL
        MOV     B,M
        INX     H
        XTHL
        CALL    GETC
        CMP     B
        JNZ     SNERR
        INX     H
        RET

;-----------------------------------------------------------------------
; Errors
;-----------------------------------------------------------------------
SNERR:  MVI     E,0
        JMP     ERROR
ULERR:  MVI     E,1
        JMP     ERROR
RGERR:  MVI     E,2
        JMP     ERROR
NFERR:  MVI     E,3
        JMP     ERROR
OMERR:  MVI     E,4
        JMP     ERROR
DZERR:  MVI     E,5
        JMP     ERROR
ODERR:  MVI     E,6
        JMP     ERROR
BSERR:  MVI     E,7
        JMP     ERROR
TMERR:  MVI     E,8
        JMP     ERROR
STERR:  MVI     E,9
        JMP     ERROR
FCERR:  MVI     E,10
        JMP     ERROR
DDERR:  MVI     E,11
        JMP     ERROR
OVERR:  MVI     E,12
        JMP     ERROR
TPERR:  MVI     E,13
ERROR:  XRA     A
        STA     OUTDEV
        PUSH    D
        CALL    CRLFC
        MVI     A,'?'
        CALL    OUTCH
        POP     D
        LXI     H,ERRMSG
ER1:    MOV     A,E
        ORA     A
        JZ      ER3
ER2:    MOV     A,M
        INX     H
        ORA     A
        JNZ     ER2
        DCR     E
        JMP     ER1
ER3:    CALL    PRMSG
        LXI     H,MERR
        CALL    PRMSG
INLINE: LHLD    CURLP
        MOV     A,H
        ORA     L
        JZ      ER4
        LXI     H,MIN
        CALL    PRMSG
        LHLD    CURLN
        XCHG
        CALL    PRLNUM
ER4:    CALL    CRLF
        JMP     WARM

BREAK:  XRA     A
        STA     OUTDEV
        STA     KEYBUF
        CALL    CRLFC
        LXI     H,MBREAK
        CALL    PRMSG
        JMP     INLINE

ERRMSG: DB      'SYNTAX',0
        DB      'UNDEFINED LINE',0
        DB      'RETURN WITHOUT GOSUB',0
        DB      'NEXT WITHOUT FOR',0
        DB      'OUT OF MEMORY',0
        DB      'DIVISION BY ZERO',0
        DB      'OUT OF DATA',0
        DB      'BAD SUBSCRIPT',0
        DB      'TYPE MISMATCH',0
        DB      'STRING TOO COMPLEX',0
        DB      'ILLEGAL QUANTITY',0
        DB      'REDIMENSIONED ARRAY',0
        DB      'TOO MANY GOSUB/FOR',0
        DB      'TAPE',0

MBANR:  DB      CR,LF,'TINY BASIC 8800  V1.0',CR,LF,0
MFREE:  DB      ' BYTES FREE',CR,LF,0
MOK:    DB      'OK',CR,LF,0
MERR:   DB      ' ERROR',0
MIN:    DB      ' IN ',0
MBREAK: DB      'BREAK',0
MREDO:  DB      '?REDO',CR,LF,0
MKILL:  DB      ' ^U',CR,LF,0

;-----------------------------------------------------------------------
; Data area
;-----------------------------------------------------------------------
CODEEND EQU     $
STKTOP: DS      2
STKLIM: DS      2
PRGEND: DS      2
ARRTOP: DS      2
CURLP:  DS      2
CURLN:  DS      2
DATPTR: DS      2
CSP:    DS      2
CSN:    DS      1
STRSP:  DS      2
TXTSRC: DS      2
TXTSAV: DS      2
LINNUM: DS      2
INSN:   DS      1
CRDST:  DS      2
SEED:   DS      2
KEYBUF: DS      1
OUTCOL: DS      1
OUTDEV: DS      1
FORVAR: DS      1
FORLIM: DS      2
FORSTP: DS      2
NXVAR:  DS      1
NXENT:  DS      2
NXVADR: DS      2
ONTYPE: DS      1
INVARS: DS      2
INVPTR: DS      2
INPTR:  DS      2
INADDR: DS      2
LSTEND: DS      2
CSNAME: DS      1
MIDCNT: DS      1
WMASK:  DS      1
CVPTR:  DS      2
IOCODE: DS      3
NUMB:   DS      8
VARS:   DS      52
ARRTAB: DS      104
LBUF:   DS      82
TBUF:   DS      86
CSTACK: DS      160
STRSTK: DS      NSTR*SSIZ
STREND  EQU     $
SVARS:  DS      26*SSIZ
        DS      64
ISTACK  EQU     $
PROG:   DS      1

        END     COLD
