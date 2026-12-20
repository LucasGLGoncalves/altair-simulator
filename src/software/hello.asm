;=======================================================================
;  HELLO, WORLD on the terminal (88-2SIO port A).
;  Prints the message, then waits for a key and prints it again.
;=======================================================================
        ORG     0
START:  LXI     SP,0100H
        LXI     H,MSG
NEXT:   MOV     A,M
        ORA     A
        JZ      WAITK
        CALL    PUTC
        INX     H
        JMP     NEXT
WAITK:  IN      10H
        RRC
        JNC     WAITK
        IN      11H
        JMP     START
PUTC:   PUSH    PSW
PW:     IN      10H
        ANI     02H
        JZ      PW
        POP     PSW
        OUT     11H
        RET
MSG:    DB      0DH,0AH,'HELLO, WORLD!  THIS IS YOUR ALTAIR 8800.',0DH,0AH
        DB      'PRESS ANY KEY...',0
        END
