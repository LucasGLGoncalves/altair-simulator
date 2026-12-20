;=======================================================================
;  LIFE - John Conway's Game of Life (1970) on the VDM-1 screen
;  Written for the Altair 8800 simulator. Martin Gardner's column made
;  Life one of the favourite programs of the first microcomputer owners.
;
;  The 64 x 16 screen is a closed world (the edges wrap around). Each
;  generation: a live cell with 2 or 3 neighbours survives, an empty cell
;  with exactly 3 neighbours comes alive, every other cell is empty.
;  Flip sense switch A8 to start a new random world. With A9 up the
;  world starts with gliders instead of random cells.
;  Show the VDM-1 in a pane to watch. Higher clock = faster generations.
;=======================================================================
VDM     EQU     0CC00H
CUR     EQU     1000H           ; current generation, 1 byte per cell
NXT     EQU     1400H           ; next generation
LIVE    EQU     0A0H            ; inverse-video space: a solid block

        ORG     0
        LXI     SP,0400H
        XRA     A
        OUT     0C8H            ; no scroll, no blanking
        IN      0FFH
        STA     PREV
NEW:    LXI     H,CUR           ; clear the world
        LXI     B,1024
CLR:    MVI     M,0
        INX     H
        DCX     B
        MOV     A,B
        ORA     C
        JNZ     CLR
        IN      0FFH
        ANI     02H             ; A9 up: gliders
        JNZ     GLID
        LXI     H,CUR           ; random world, about 1 cell in 4
        LXI     B,1024
RND1:   CALL    RAND
        ANI     03H
        MVI     M,0
        JNZ     RND2
        MVI     M,1
RND2:   INX     H
        DCX     B
        MOV     A,B
        ORA     C
        JNZ     RND1
        JMP     SHOWG
GLID:   LXI     D,GTAB          ; a fleet of gliders
GL1:    LDAX    D
        INX     D
        MOV     L,A
        LDAX    D
        INX     D
        MOV     H,A
        ORA     L
        JZ      SHOWG
        MVI     M,1
        JMP     GL1
SHOWG:  CALL    COPY

GEN:    IN      0FFH            ; A8 changed: new world
        MOV     C,A
        LDA     PREV
        XRA     C
        MOV     B,A
        MOV     A,C
        STA     PREV
        MOV     A,B
        ANI     01H
        JNZ     NEW
        MVI     B,0             ; row counter 0..15
ROWS:   MOV     A,B             ; row bases: up, middle, down (wrapped)
        DCR     A
        CALL    RBASE
        SHLD    UPR
        MOV     A,B
        CALL    RBASE
        SHLD    MIR
        MOV     A,B
        INR     A
        CALL    RBASE
        SHLD    DNR
        MVI     C,0             ; column 0..63
COLS:   MOV     A,C             ; D = column-1, E = column+1 (wrapped)
        DCR     A
        ANI     3FH
        MOV     D,A
        MOV     A,C
        INR     A
        ANI     3FH
        MOV     E,A
        PUSH    B
        MVI     B,0             ; neighbour count
        LHLD    UPR
        CALL    ROW3
        LHLD    DNR
        CALL    ROW3
        LHLD    MIR
        MOV     A,L
        ORA     D
        MOV     L,A
        MOV     A,M
        ADD     B
        MOV     B,A
        MOV     A,L
        ANI     0C0H
        ORA     E
        MOV     L,A
        MOV     A,M
        ADD     B
        MOV     B,A
        MOV     A,L             ; the cell itself
        ANI     0C0H
        POP     D               ; D = row, E = column
        PUSH    D
        ORA     E
        MOV     L,A
        MOV     A,B
        MVI     B,1
        CPI     3
        JZ      ALIVE
        DCR     B
        CPI     2
        JNZ     ALIVE
        MOV     B,M             ; 2 neighbours: stays as it is
ALIVE:  MOV     A,H             ; same place in NXT (CUR + 400h)
        ADI     04H
        MOV     H,A
        MOV     M,B
        POP     B
        INR     C
        MOV     A,C
        CPI     64
        JNZ     COLS
        INR     B
        MOV     A,B
        CPI     16
        JNZ     ROWS
        LXI     H,NXT           ; NXT -> CUR
        LXI     D,CUR
        LXI     B,1024
MOVE:   MOV     A,M
        STAX    D
        INX     H
        INX     D
        DCX     B
        MOV     A,B
        ORA     C
        JNZ     MOVE
        CALL    COPY
        JMP     GEN

; ROW3 - add the cells at columns D, C, E of the row whose base is HL
ROW3:   MOV     A,L
        ORA     D
        MOV     L,A
        MOV     A,M
        ADD     B
        MOV     B,A
        MOV     A,L
        ANI     0C0H
        ORA     C
        MOV     L,A
        MOV     A,M
        ADD     B
        MOV     B,A
        MOV     A,L
        ANI     0C0H
        ORA     E
        MOV     L,A
        MOV     A,M
        ADD     B
        MOV     B,A
        RET

; RBASE - HL = CUR + 64 * (A mod 16)
RBASE:  ANI     0FH
        RRC
        RRC
        MOV     L,A
        ANI     03H
        ADI     HIGH CUR
        MOV     H,A
        MOV     A,L
        ANI     0C0H
        MOV     L,A
        RET

; COPY - draw CUR on the VDM-1
COPY:   LXI     H,CUR
        LXI     D,VDM
        LXI     B,1024
CP1:    MOV     A,M
        ORA     A
        MVI     A,' '
        JZ      CP2
        MVI     A,LIVE
CP2:    STAX    D
        INX     H
        INX     D
        DCX     B
        MOV     A,B
        ORA     C
        JNZ     CP1
        RET

; RAND - 16-bit Galois LFSR, A = new low byte
RAND:   PUSH    H
        LHLD    SEED
        DAD     H
        JNC     RA1
        MOV     A,L
        XRI     2DH
        MOV     L,A
RA1:    SHLD    SEED
        MOV     A,L
        POP     H
        RET

; five gliders heading down and to the right
GLROW   MACRO   GR,GC
        DW      CUR+(GR)*64+(GC)+1, CUR+(GR)*64+(GC)+64+2
        DW      CUR+(GR)*64+(GC)+128, CUR+(GR)*64+(GC)+129, CUR+(GR)*64+(GC)+130
        ENDM
GTAB:   GLROW   1,2
        GLROW   2,14
        GLROW   6,30
        GLROW   1,44
        GLROW   9,54
        DW      0

PREV:   DS      1
SEED:   DW      0ACE1H
UPR:    DW      0
MIR:    DW      0
DNR:    DW      0
        END
