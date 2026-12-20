;=======================================================================
;  TAPE LOADER - STAGE 1 (toggle in at 0000h)  -- template
;  STAT/DATA = serial board ports, WAITOP = JNC for 88-2SIO, JC for 88-SIO/ACR
;=======================================================================
        ORG     0
        LXI     H,001EH         ; stage 2 goes right after this code
W1:     IN      STAT
        RRC
        DB      WAITOP
        DW      W1
        IN      DATA
        ORA     A               ; skip blank leader
        JZ      W1
        MOV     B,A             ; first non-zero byte = length of stage 2
W2:     IN      STAT
        RRC
        DB      WAITOP
        DW      W2
        IN      DATA
        MOV     M,A
        INX     H
        DCR     B
        JNZ     W2              ; falls into stage 2 at 001Eh
        END
