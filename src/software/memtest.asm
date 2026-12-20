;=======================================================================
;  MEMORY TEST - walks patterns 00h,55h,AAh,FFh through memory from
;  0100h up to the address in the switches (A15-A8 = high byte).
;  On error it halts with the bad address on HL (examine 00F0h-00F1h).
;  While running, the data LEDs show the patterns flowing by.
;=======================================================================
        ORG     0
        LXI     SP,00F0H
START:  IN      0FFH            ; high byte of the end address
        ORA     A
        JNZ     S1
        MVI     A,0CCH
S1:     MOV     D,A
        LXI     B,PATS
NEXTP:  LDAX    B
        CPI     01H             ; end of pattern list
        JZ      START
        MOV     E,A
        LXI     H,0100H
FILL:   MOV     M,E
        INX     H
        MOV     A,H
        CMP     D
        JNZ     FILL
        LXI     H,0100H
CHK:    MOV     A,M
        CMP     E
        JNZ     BAD
        INX     H
        MOV     A,H
        CMP     D
        JNZ     CHK
        INX     B
        JMP     NEXTP
BAD:    SHLD    00F0H
        HLT
PATS:   DB      00H,55H,0AAH,0FFH,01H
        END
