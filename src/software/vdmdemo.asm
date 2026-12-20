;=======================================================================
;  VDM-1 DEMO - Processor Technology VDM-1 at CC00h, control port C8h.
;  Writes a title, the character set and scrolls a banner line.
;=======================================================================
VDM     EQU     0CC00H
        ORG     0
        LXI     SP,0100H
        XRA     A
        OUT     0C8H            ; no scroll, no blanking
        LXI     H,VDM           ; clear screen
        LXI     B,1024
CLR:    MVI     M,' '
        INX     H
        DCX     B
        MOV     A,B
        ORA     C
        JNZ     CLR
        LXI     H,VDM+18        ; title on row 0
        LXI     D,TITLE
        CALL    PUTS
        LXI     H,VDM+64*2      ; character set rows 2-3
        MVI     A,' '
CSET:   MOV     M,A
        INX     H
        INR     A
        CPI     80H
        JNZ     CSET
        LXI     H,VDM+64*5+4    ; inverse video line
        LXI     D,INV
INVL:   LDAX    D
        ORA     A
        JZ      MAIN
        ORI     80H
        MOV     M,A
        INX     H
        INX     D
        JMP     INVL
MAIN:   LXI     H,VDM+64*9      ; moving banner on row 9
        MVI     C,0
MV1:    PUSH    H
        MVI     B,64
MV2:    MVI     M,' '
        INX     H
        DCR     B
        JNZ     MV2
        POP     H
        PUSH    H
        MOV     A,C
        ADD     L
        MOV     L,A
        LXI     D,BANNER
        CALL    PUTS
        POP     H
        LXI     D,0
DLY:    DCX     D
        MOV     A,D
        ORA     E
        JNZ     DLY
        INR     C
        MOV     A,C
        CPI     40
        JC      MV1
        MVI     C,0
        JMP     MV1
PUTS:   LDAX    D
        ORA     A
        RZ
        MOV     M,A
        INX     H
        INX     D
        JMP     PUTS
TITLE:  DB      'PROCESSOR TECHNOLOGY VDM-1  64 X 16',0
INV:    DB      ' INVERSE VIDEO: BIT 7 SET ',0
BANNER: DB      '<<< ALTAIR 8800 >>>',0
        END
