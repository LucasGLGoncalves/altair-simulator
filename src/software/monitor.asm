;=======================================================================
;  MONITOR 8800 - a small machine-language monitor (Altair simulator)
;  Loads at D000h (needs 64 KB of RAM). Console: 88-2SIO port A.
;  Commands (hexadecimal numbers):
;    D aaaa [bbbb]   dump memory (hex + ASCII)
;    E aaaa          examine/edit: type a new byte and RETURN,
;                    RETURN alone keeps the byte, '.' ends
;    F aaaa bbbb xx  fill memory with xx
;    G aaaa          go: CALL aaaa (RET comes back to the monitor)
;    I pp            input from port pp
;    O pp xx         output xx to port pp
;    H               help
;=======================================================================
        ORG     0D000H
ACIAS   EQU     10H
ACIAD   EQU     11H
CR      EQU     0DH
LF      EQU     0AH

MSTART: LXI     SP,MSTACK
        MVI     A,03H
        OUT     ACIAS
        MVI     A,11H
        OUT     ACIAS
        LXI     H,MSGHI
        CALL    PUTS
MLOOP:  LXI     SP,MSTACK
        LXI     H,MSGPR
        CALL    PUTS
        CALL    GETLN
        LXI     H,LINE
        CALL    SKIPSP
        ORA     A
        JZ      MLOOP
        INX     H
        CPI     'D'
        JZ      CDUMP
        CPI     'E'
        JZ      CEDIT
        CPI     'F'
        JZ      CFILL
        CPI     'G'
        JZ      CGO
        CPI     'I'
        JZ      CIN
        CPI     'O'
        JZ      COUT
        CPI     'H'
        JZ      CHELP
MERR:   LXI     H,MSGER
        CALL    PUTS
        JMP     MLOOP

CHELP:  LXI     H,MSGHL
        CALL    PUTS
        JMP     MLOOP

; D aaaa [bbbb]
CDUMP:  CALL    GETHEX
        JC      MERR
        PUSH    D
        CALL    GETHEX
        JNC     CD1
        POP     D
        PUSH    D
        LXI     H,127
        DAD     D
        XCHG
CD1:    POP     H               ; HL = start, DE = end
CD2:    CALL    CRLF
        CALL    PHEXW
        MVI     A,':'
        CALL    PUTC
        PUSH    H
        MVI     B,16
CD3:    MVI     A,' '
        CALL    PUTC
        MOV     A,M
        CALL    PHEXB
        INX     H
        DCR     B
        JNZ     CD3
        POP     H
        MVI     A,' '
        CALL    PUTC
        CALL    PUTC
        MVI     B,16
CD4:    MOV     A,M
        CPI     ' '
        JC      CD5
        CPI     7FH
        JC      CD6
CD5:    MVI     A,'.'
CD6:    CALL    PUTC
        ; stop if HL == DE
        MOV     A,L
        CMP     E
        JNZ     CD7
        MOV     A,H
        CMP     D
        JZ      MLOOP
CD7:    INX     H
        DCR     B
        JNZ     CD4
        CALL    BRK
        JMP     CD2

; E aaaa
CEDIT:  CALL    GETHEX
        JC      MERR
        XCHG
CE1:    CALL    CRLF
        CALL    PHEXW
        MVI     A,':'
        CALL    PUTC
        MVI     A,' '
        CALL    PUTC
        MOV     A,M
        CALL    PHEXB
        MVI     A,' '
        CALL    PUTC
        PUSH    H
        CALL    GETLN
        LXI     H,LINE
        CALL    SKIPSP
        CPI     '.'
        JZ      CE3
        ORA     A
        JZ      CE2
        CALL    GETHEX
        JC      CE4
        MOV     A,E
        POP     H
        MOV     M,A
        INX     H
        JMP     CE1
CE2:    POP     H
        INX     H
        JMP     CE1
CE3:    POP     H
        JMP     MLOOP
CE4:    POP     H
        JMP     CE1

; F aaaa bbbb xx
CFILL:  CALL    GETHEX
        JC      MERR
        PUSH    D
        CALL    GETHEX
        JC      MERR
        PUSH    D
        CALL    GETHEX
        JC      MERR
        MOV     C,E
        POP     D               ; end
        POP     H               ; start
CF1:    MOV     M,C
        MOV     A,L
        CMP     E
        JNZ     CF2
        MOV     A,H
        CMP     D
        JZ      MLOOP
CF2:    INX     H
        JMP     CF1

; G aaaa
CGO:    CALL    GETHEX
        JC      MERR
        LXI     H,MLOOP
        PUSH    H
        XCHG
        PCHL

; I pp
CIN:    CALL    GETHEX
        JC      MERR
        MOV     A,E
        STA     IOC+1
        MVI     A,0DBH
        STA     IOC
        MVI     A,0C9H
        STA     IOC+2
        CALL    IOC
        PUSH    PSW
        CALL    CRLF
        POP     PSW
        CALL    PHEXB
        JMP     MLOOP

; O pp xx
COUT:   CALL    GETHEX
        JC      MERR
        MOV     A,E
        STA     IOC+1
        CALL    GETHEX
        JC      MERR
        MVI     A,0D3H
        STA     IOC
        MVI     A,0C9H
        STA     IOC+2
        MOV     A,E
        CALL    IOC
        JMP     MLOOP

; GETHEX: parse hex number at HL -> DE, CY if none
GETHEX: CALL    SKIPSP
        LXI     D,0
        CALL    HEXV
        RC
GH1:    XCHG
        DAD     H
        DAD     H
        DAD     H
        DAD     H
        ORA     L
        MOV     L,A
        XCHG
        INX     H
        MOV     A,M
        CALL    HEXV
        JNC     GH1
        ORA     A
        RET
HEXV:   MOV     A,M
        SUI     '0'
        RC
        CPI     10
        CMC
        RNC
        SUI     7
        CPI     10
        RC
        CPI     16
        CMC
        RET

SKIPSP: MOV     A,M
        CPI     ' '
        RNZ
        INX     H
        JMP     SKIPSP

; GETLN: read a line into LINE (upper case), 0-terminated
GETLN:  LXI     H,LINE
        MVI     B,0
GL1:    CALL    GETC
        CPI     CR
        JZ      GL3
        CPI     08H
        JZ      GL4
        CPI     7FH
        JZ      GL4
        CPI     ' '
        JC      GL1
        CPI     'a'
        JC      GL2
        CPI     'z'+1
        JNC     GL2
        SUI     20H
GL2:    MOV     C,A
        MOV     A,B
        CPI     40
        JNC     GL1
        MOV     A,C
        MOV     M,A
        INX     H
        INR     B
        CALL    PUTC
        JMP     GL1
GL4:    MOV     A,B
        ORA     A
        JZ      GL1
        DCX     H
        DCR     B
        MVI     A,08H
        CALL    PUTC
        MVI     A,' '
        CALL    PUTC
        MVI     A,08H
        CALL    PUTC
        JMP     GL1
GL3:    MVI     M,0
        RET

BRK:    IN      ACIAS
        RRC
        RNC
        IN      ACIAD
        CPI     03H
        JZ      MLOOP
        RET

GETC:   IN      ACIAS
        RRC
        JNC     GETC
        IN      ACIAD
        ANI     7FH
        RET
PUTC:   PUSH    PSW
PC1:    IN      ACIAS
        ANI     02H
        JZ      PC1
        POP     PSW
        OUT     ACIAD
        RET
PUTS:   MOV     A,M
        ORA     A
        RZ
        CALL    PUTC
        INX     H
        JMP     PUTS
CRLF:   MVI     A,CR
        CALL    PUTC
        MVI     A,LF
        JMP     PUTC
PHEXW:  MOV     A,H
        CALL    PHEXB
        MOV     A,L
PHEXB:  PUSH    PSW
        RRC
        RRC
        RRC
        RRC
        CALL    PHEXN
        POP     PSW
PHEXN:  ANI     0FH
        ADI     '0'
        CPI     '9'+1
        JC      PUTC
        ADI     7
        JMP     PUTC

MSGHI:  DB      CR,LF,'MONITOR 8800 V1.0  (H = HELP)',0
MSGPR:  DB      CR,LF,'*',0
MSGER:  DB      ' ?',0
MSGHL:  DB      CR,LF,'D AAAA [BBBB]  DUMP'
        DB      CR,LF,'E AAAA         EDIT (. = END)'
        DB      CR,LF,'F AAAA BBBB XX FILL'
        DB      CR,LF,'G AAAA         GO'
        DB      CR,LF,'I PP / O PP XX PORT IN / OUT',0
IOC:    DS      3
LINE:   DS      42
        DS      64
MSTACK  EQU     $
        END     MSTART
