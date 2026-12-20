;=======================================================================
;  REACTION TIMER - test your reflexes on the front panel
;  Written for the Altair 8800 simulator.
;
;  A8 glows while the machine waits a random time. When A15-A8 all
;  light up, flip any sense switch as fast as you can. Your time then
;  shows in binary on A15-A8, in hundredths of a second (at 2 MHz).
;  Flip too early and the lights flash: false start.
;  After the result, flip any switch to try again.
;  Tip: turn SAFE SWITCH off on the top bar for instant switches.
;=======================================================================
        ORG     0
START:  LXI     SP,0400H
        MVI     E,0
        IN      0FFH
        STA     PREV
        LHLD    SEED            ; random wait: 100 to 355 slices of 10 ms
        DAD     H
        JNC     R1
        MOV     A,L
        XRI     2DH
        MOV     L,A
R1:     MOV     A,H
        ORA     L
        JNZ     R2
        INR     L
R2:     SHLD    SEED
        MOV     A,L
        MOV     B,A
        MVI     D,01H           ; A8 = "get ready"
DELAY:  CALL    TICK
        JNZ     FALSE
        DCR     B
        JNZ     DELAY
        MVI     B,100
DELAY2: CALL    TICK
        JNZ     FALSE
        DCR     B
        JNZ     DELAY2
; GO! count ticks until a switch changes
        MVI     D,0FFH
        MVI     B,0
COUNT:  CALL    TICK
        JNZ     DONE
        INR     B
        JNZ     COUNT
        DCR     B               ; too slow: 255
DONE:   MOV     A,B
        STA     TIME
        LHLD    SEED            ; stir the reaction time into the seed
        ADD     L
        MOV     L,A
        SHLD    SEED
        MVI     D,0
        MVI     B,40
QUIET:  CALL    TICK            ; let the switch settle
        DCR     B
        JNZ     QUIET
SHOWT:  LDA     TIME
        MOV     D,A
        CALL    TICK
        JZ      SHOWT
        JMP     START

FALSE:  MVI     C,5             ; false start: flash
FS1:    MVI     D,0FFH
        MVI     B,15
FS2:    CALL    TICK
        DCR     B
        JNZ     FS2
        MVI     D,0
        MVI     B,15
FS3:    CALL    TICK
        DCR     B
        JNZ     FS3
        DCR     C
        JNZ     FS1
        JMP     START

; TICK - show D on A15-A8 for about 10 ms at 2 MHz, then read the
; sense switches. NZ if any changed since the last TICK.
TICK:   PUSH    B
        MVI     B,2
TK1:    MVI     C,0
TK2:    LDAX    D
        LDAX    D
        LDAX    D
        LDAX    D
        DCR     C
        JNZ     TK2
        DCR     B
        JNZ     TK1
        IN      0FFH
        MOV     C,A
        LDA     PREV
        XRA     C
        MOV     B,A
        MOV     A,C
        STA     PREV
        MOV     A,B
        ORA     A
        POP     B
        RET

PREV:   DS      1
TIME:   DS      1
SEED:   DW      1234H
        END
