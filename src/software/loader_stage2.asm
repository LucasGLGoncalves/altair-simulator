;=======================================================================
;  TAPE LOADER - STAGE 2 (Altair 8800 simulator)
;  Punched at the start of every binary tape, right after the length byte.
;  Stage 1 (toggled in at 0000h, or copied there by the boot PROM) loads
;  these bytes at 001Eh and falls into them.  Stage 2 copies the port
;  numbers from stage 1, so the same tape works on any serial board.
;
;  Record formats on tape:
;    3Ch  count  addrLo addrHi  data[count]  checksum   (count 0 = 256)
;    78h  startLo startHi                                (end: jump)
;  checksum = addrLo + addrHi + sum(data), modulo 256
;  Errors: HLT at CKERR (checksum) or MEMERR (memory not writable).
;=======================================================================
        ORG     001EH
ST2:    LXI     SP,0100H        ; stack just below 0100h
        LDA     0011H           ; status port used by stage 1
        STA     GB1+1
        LDA     0013H           ; JNC (ACIA) or JC (SIO/ACR)
        STA     GB2
        LDA     0017H           ; data port
        STA     GB3+1
REC:    CALL    GETB
        CPI     3CH
        JZ      DATA
        CPI     78H
        JNZ     REC
        CALL    GETB
        MOV     L,A
        CALL    GETB
        MOV     H,A
        PCHL
DATA:   CALL    GETB
        MOV     B,A
        CALL    GETB
        MOV     L,A
        MOV     C,A
        CALL    GETB
        MOV     H,A
        ADD     C
        MOV     C,A
DLOOP:  CALL    GETB
        MOV     M,A
        CMP     M
        JNZ     MEMERR
        ADD     C
        MOV     C,A
        INX     H
        DCR     B
        JNZ     DLOOP
        CALL    GETB
        CMP     C
        JZ      REC
CKERR:  HLT
        JMP     CKERR
MEMERR: HLT
        JMP     MEMERR
GETB:
GB1:    IN      0
        RRC
GB2:    JNC     GB1
GB3:    IN      0
        RET
        END
