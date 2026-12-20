;=======================================================================
;  BOOT PROM (88-PMC at FF00h) - Altair 8800 simulator
;  EXAMINE FF00, then RUN.  Sense switches A9 A8 select the device:
;     A9 A8 = 0 0  88-2SIO port B (12h/13h)  - ASR-33 tape reader
;     A9 A8 = 0 1  88-2SIO port A (10h/11h)  - console port
;     A9 A8 = 1 0  88-SIO         (00h/01h)
;     A9 A8 = 1 1  88-ACR cassette (06h/07h)
;  The PROM copies the matching 30-byte stage-1 loader to 0000h and runs it.
;=======================================================================
        ORG     0FF00H
BOOT:   IN      0FFH
        ANI     03H
        MOV     B,A
        LXI     H,VARS
        LXI     D,30
BT1:    MOV     A,B
        ORA     A
        JZ      BT2
        DAD     D
        DCR     B
        JMP     BT1
BT2:    LXI     D,0000H
        MVI     B,30
BT3:    MOV     A,M
        STAX    D
        INX     H
        INX     D
        DCR     B
        JNZ     BT3
        JMP     0000H
VARS:
STAGE1  MACRO   STAT,DATA,WOP
        DB      21H,1EH,00H, 0DBH,STAT, 0FH, WOP,03H,00H, 0DBH,DATA, 0B7H, 0CAH,03H,00H, 47H
        DB      0DBH,STAT, 0FH, WOP,10H,00H, 0DBH,DATA, 77H, 23H, 05H, 0C2H,10H,00H
        ENDM
        STAGE1  12H,13H,0D2H
        STAGE1  10H,11H,0D2H
        STAGE1  00H,01H,0DAH
        STAGE1  06H,07H,0DAH
        END
