;=======================================================================
;  LINE PRINTER TEST PAGE (88-LPC, status 02h bit0 = ready, data 03h)
;  Prints a header and the classic "ripple" pattern of 80 columns.
;=======================================================================
        ORG     0
        LXI     SP,0100H
        LXI     H,HEAD
        CALL    PRS
        MVI     C,32            ; first character of the ripple
        MVI     D,40            ; lines
LINE:   MOV     A,C
        MVI     B,80
COL:    CALL    PCH
        INR     A
        CPI     127
        JC      C2
        MVI     A,32
C2:     DCR     B
        JNZ     COL
        MVI     A,0DH
        CALL    PCH
        MVI     A,0AH
        CALL    PCH
        INR     C
        MOV     A,C
        CPI     127
        JC      C3
        MVI     C,32
C3:     DCR     D
        JNZ     LINE
        MVI     A,0CH           ; form feed
        CALL    PCH
        HLT
PRS:    MOV     A,M
        ORA     A
        RZ
        CALL    PCH
        INX     H
        JMP     PRS
PCH:    PUSH    PSW
PW:     IN      02H
        ANI     01H
        JZ      PW
        POP     PSW
        OUT     03H
        RET
HEAD:   DB      'ALTAIR 8800 SIMULATOR - LINE PRINTER TEST PAGE - 80 COLUMNS',0DH,0AH
        DB      '1234567890123456789012345678901234567890'
        DB      '1234567890123456789012345678901234567890',0DH,0AH,0AH,0
        END
