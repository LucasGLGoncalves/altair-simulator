;=======================================================================
;  KILL THE BIT - Dean McDaniel, 1975 (classic Altair 8800 game)
;  A lit bit runs across the upper address LEDs (A15-A8). Flip the
;  matching sense switch up and down at the right moment to kill it.
;  Missing makes a new bit appear.  Speed: change the 0EH constant.
;=======================================================================
        ORG     0
        LXI     H,0             ; counter
        MVI     D,080H          ; initial bit
        LXI     B,0EH           ; speed (higher = faster)
BEG:    LDAX    D               ; put D on the upper address lines
        LDAX    D
        LDAX    D
        LDAX    D
        DAD     B               ; delay counter
        JNC     BEG
        IN      0FFH            ; read sense switches
        XRA     D               ; a switch toggles its bit
        RRC                     ; rotate the pattern
        MOV     D,A
        JMP     BEG
        END
