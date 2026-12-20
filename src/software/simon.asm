;=======================================================================
;  LIGHT MEMORY - a "repeat the sequence" game for the front panel
;  Written for the Altair 8800 simulator.
;
;  While the lights chase, flip any sense switch (A15-A8) to start.
;  The machine shows a sequence of lights on A15-A8, one at a time.
;  Repeat it: for each light, flip the switch under it (up or down -
;  any change counts). Get it right and the sequence grows by one.
;  A mistake flashes all the lights; then the length you reached blinks
;  in binary. Flip any switch to play again. Reach 32 and you win.
;  Tip: turn SAFE SWITCH off on the top bar for instant switches.
;=======================================================================
        ORG     0
START:  LXI     SP,0400H
        MVI     E,0
        IN      0FFH
        STA     PREV
; attract mode: a chasing light; the wait also seeds the random numbers
        MVI     D,01H
ATT:    MVI     B,25
ATT1:   PUSH    B
        CALL    SHOW
        LHLD    SEED
        INX     H
        SHLD    SEED
        CALL    CHANGE
        POP     B
        JNZ     GO
        DCR     B
        JNZ     ATT1
        MOV     A,D
        RLC
        MOV     D,A
        JMP     ATT
GO:     LHLD    SEED
        MOV     A,H
        ORA     L
        JNZ     GO1
        INX     H
        SHLD    SEED
GO1:    MVI     B,20            ; stir the generator
GO2:    CALL    RAND
        DCR     B
        JNZ     GO2
        XRA     A
        STA     LEN
        MVI     D,0
        MVI     B,60
        CALL    HOLD

ROUND:  LDA     LEN             ; add one light to the sequence
        MOV     L,A
        MVI     H,0
        LXI     B,SEQ
        DAD     B
        CALL    RAND
        ANI     07H
        MOV     M,A
        LDA     LEN
        INR     A
        STA     LEN
; play the sequence
        LXI     H,SEQ
        LDA     LEN
        MOV     C,A
PLAY:   MOV     A,M
        CALL    BIT
        MOV     D,A
        MVI     B,60
        CALL    HOLD
        MVI     D,0
        MVI     B,25
        CALL    HOLD
        INX     H
        DCR     C
        JNZ     PLAY
; the player repeats it
        IN      0FFH
        STA     PREV
        LXI     H,SEQ
        LDA     LEN
        MOV     C,A
ASK:    MVI     D,0
WAIT:   PUSH    B
        CALL    SHOW
        CALL    CHANGE          ; A = changed switches
        POP     B
        JZ      WAIT
        MOV     B,A             ; B = the highest changed bit
        MVI     A,80H
HIBIT:  MOV     D,A
        ANA     B
        JNZ     GOT
        MOV     A,D
        RRC
        JMP     HIBIT
GOT:    MOV     A,M             ; expected light
        CALL    BIT
        CMP     D
        JNZ     WRONG
        PUSH    B               ; echo the light briefly
        MVI     B,20
        CALL    HOLD
        POP     B
        INX     H
        DCR     C
        JNZ     ASK
        MVI     D,0             ; round complete
        MVI     B,70
        CALL    HOLD
        LDA     LEN
        CPI     32
        JNZ     ROUND
        MVI     C,8             ; 32 lights: victory chase
WIN:    MVI     D,0AAH
        MVI     B,20
        CALL    HOLD
        MVI     D,55H
        MVI     B,20
        CALL    HOLD
        DCR     C
        JNZ     WIN
        JMP     SCORE

WRONG:  MVI     C,4             ; flash all
WF:     MVI     D,0FFH
        MVI     B,25
        CALL    HOLD
        MVI     D,0
        MVI     B,25
        CALL    HOLD
        DCR     C
        JNZ     WF
        LDA     LEN             ; score = completed length
        DCR     A
        STA     LEN
SCORE:  IN      0FFH
        STA     PREV
SC1:    LDA     LEN
        MOV     D,A
        MVI     B,80
        CALL    WATCH
        JNZ     START
        MVI     D,0
        MVI     B,30
        CALL    WATCH
        JNZ     START
        JMP     SC1

; BIT - A = 1 shl A (A = 0..7)
BIT:    PUSH    B
        MOV     B,A
        MVI     A,1
        INR     B
BIT1:   DCR     B
        JZ      BIT2
        RLC
        JMP     BIT1
BIT2:   POP     B
        RET

; RAND - 16-bit Galois LFSR (x^16+x^5+x^3+x^2+1); returns A = new low byte
RAND:   PUSH    H
        LHLD    SEED
        DAD     H
        JNC     RA1
        MOV     A,L
        XRI     2DH
        MOV     L,A
RA1:    SHLD    SEED
        MOV     A,H
        XRA     L
        POP     H
        RET

; CHANGE - A = sense switches that changed since PREV (Z if none)
CHANGE: IN      0FFH
        PUSH    B
        MOV     B,A
        LDA     PREV
        XRA     B
        MOV     C,A
        MOV     A,B
        STA     PREV
        MOV     A,C
        ORA     A
        POP     B
        RET

; SHOW - keep D on the upper address lights for one slice (about 5 ms)
SHOW:   PUSH    B
        MVI     C,0
SH1:    LDAX    D
        LDAX    D
        LDAX    D
        LDAX    D
        DCR     C
        JNZ     SH1
        POP     B
        RET

; HOLD - show D for B slices
HOLD:   CALL    SHOW
        DCR     B
        JNZ     HOLD
        RET

; WATCH - show D for B slices; NZ if any sense switch changed
WATCH:  CALL    SHOW
        CALL    CHANGE
        RNZ
        DCR     B
        JNZ     WATCH
        XRA     A
        RET

PREV:   DS      1
LEN:    DS      1
SEED:   DW      0
SEQ:    DS      32
        END
