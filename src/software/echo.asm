;=======================================================================
;  TERMINAL ECHO (88-2SIO port A, 10h/11h)
;  Everything typed on the terminal comes back. The data LEDs show the
;  character while you watch the bus.
;=======================================================================
        ORG     0
        MVI     A,03H           ; reset the 6850
        OUT     10H
        MVI     A,11H           ; 8 data bits, 2 stop bits
        OUT     10H
LOOP:   IN      10H             ; status: bit 0 = character received
        RRC
        JNC     LOOP
        IN      11H             ; read it
        MOV     B,A
TXW:    IN      10H             ; bit 1 = transmitter empty
        ANI     02H
        JZ      TXW
        MOV     A,B
        OUT     11H             ; echo
        CPI     0DH             ; carriage return -> add line feed
        JNZ     LOOP
TXW2:   IN      10H
        ANI     02H
        JZ      TXW2
        MVI     A,0AH
        OUT     11H
        JMP     LOOP
        END
