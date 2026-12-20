;=======================================================================
;  PANEL PONG - a squash game for the front-panel lights
;  Written for the Altair 8800 simulator, in the spirit of the light
;  games owners wrote in 1975-76.
;
;  The ball is the lit LED running across A15-A8. It bounces off the
;  wall at A8 and comes back. When the ball reaches A15, flip switch
;  A15 (up or down - any change counts) to hit it back. Swing too early
;  and you lose the ball. Every 3 hits the ball gets faster.
;  Three misses end the game: the number of hits then blinks in binary
;  on A15-A8. Flip any sense switch (A15-A8) to play again.
;  Tip: turn SAFE SWITCH off on the top bar for instant switches.
;=======================================================================
        ORG     0
START:  LXI     SP,0400H
        MVI     E,0             ; E stays 0: A7-A0 stay dark
        IN      0FFH
        STA     PREV
        XRA     A
        STA     HITS
        STA     MISSES
        MVI     A,45            ; initial step length in slices
        STA     SPEED
SERVE:  MVI     D,01H           ; ball at A8, moving left
        XRA     A
        STA     DIR
        STA     HITF
        MVI     A,1
        STA     ARMED
        MVI     B,90            ; short pause before the serve
        CALL    HOLD

STEP:   LDA     SPEED           ; show the ball for SPEED slices
        MOV     B,A
SLICE:  CALL    SHOW
        CALL    SWING           ; Z clear if A15 changed
        JZ      NOSW
        LDA     ARMED           ; only one swing per approach
        ORA     A
        JZ      NOSW
        XRA     A
        STA     ARMED
        MOV     A,D
        CPI     80H             ; is the ball at the paddle?
        JNZ     NOSW            ; no: the swing is wasted
        MVI     A,1
        STA     HITF
NOSW:   DCR     B
        JNZ     SLICE

        LDA     DIR             ; move the ball
        ORA     A
        JNZ     RIGHT
        MOV     A,D             ; moving left
        CPI     80H
        JZ      PADDLE
        RLC
        MOV     D,A
        JMP     STEP
PADDLE: LDA     HITF            ; ball at A15: was it hit?
        ORA     A
        JZ      MISS
        XRA     A
        STA     HITF
        INR     A
        STA     DIR             ; now moving right
        LDA     HITS
        INR     A
        STA     HITS
        MOV     C,A             ; faster every 3 hits
SP1:    MOV     A,C
        SUI     3
        MOV     C,A
        JZ      FASTER
        JNC     SP1
        JMP     BACK
FASTER: LDA     SPEED
        CPI     21
        JC      BACK
        SUI     4
        STA     SPEED
BACK:   MOV     A,D
        RRC
        MOV     D,A
        JMP     STEP
RIGHT:  MOV     A,D             ; moving right
        CPI     01H
        JZ      WALL
        RRC
        MOV     D,A
        JMP     STEP
WALL:   XRA     A               ; bounce off the wall at A8
        STA     DIR
        INR     A
        STA     ARMED
        MOV     A,D
        RLC
        MOV     D,A
        JMP     STEP

MISS:   MVI     C,3             ; flash all lights three times
MF:     MVI     D,0FFH
        MVI     B,30
        CALL    HOLD
        MVI     D,0
        MVI     B,30
        CALL    HOLD
        DCR     C
        JNZ     MF
        LDA     MISSES
        INR     A
        STA     MISSES
        CPI     3
        JNZ     SERVE

OVER:   IN      0FFH            ; game over: blink the hits
        STA     PREV
OV1:    LDA     HITS
        MOV     D,A
        MVI     B,80
        CALL    WATCH
        JNZ     START
        MVI     D,0
        MVI     B,30
        CALL    WATCH
        JNZ     START
        JMP     OV1

; SHOW - keep D on the upper address lights for one slice (about 5 ms)
SHOW:   MVI     C,0
SH1:    LDAX    D
        LDAX    D
        LDAX    D
        LDAX    D
        DCR     C
        JNZ     SH1
        RET

; HOLD - show D for B slices (C preserved)
HOLD:   PUSH    B
HO1:    PUSH    B
        CALL    SHOW
        POP     B
        DCR     B
        JNZ     HO1
        POP     B
        RET

; WATCH - show D for B slices; returns NZ if any sense switch changed
WATCH:  PUSH    B
        CALL    SHOW
        POP     B
        IN      0FFH
        MOV     C,A
        LDA     PREV
        XRA     C
        RNZ
        DCR     B
        JNZ     WATCH
        XRA     A
        RET

; SWING - NZ if switch A15 changed since the last call
SWING:  IN      0FFH
        MOV     C,A
        LDA     PREV
        XRA     C
        ANI     80H
        MOV     A,C
        STA     PREV
        RET

PREV:   DS      1
HITS:   DS      1
MISSES: DS      1
SPEED:  DS      1
DIR:    DS      1
HITF:   DS      1
ARMED:  DS      1
        END
