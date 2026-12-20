;=======================================================================
;  BINARY COUNTER on the address LEDs.
;  Register pair DE counts up; LDAX D puts its value on the address bus
;  so A15-A0 show the count (same trick as KILL THE BIT).
;  Sense switch A15 up = count faster.
;=======================================================================
        ORG     0
        LXI     D,0
LOOP:   LXI     B,0
        IN      0FFH
        ANI     80H
        MVI     H,10H           ; slow delay
        JZ      DLY
        MVI     H,01H           ; fast delay
DLY:    LDAX    D
        LDAX    D
        LDAX    D
        LDAX    D
        LDAX    D
        LDAX    D
        DCX     B
        MOV     A,B
        ANA     H
        JZ      DLY2
        JMP     DLY
DLY2:   INX     D
        JMP     LOOP
        END
