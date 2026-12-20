;=======================================================================
;  ADD TWO NUMBERS - the first program of the Altair 8800 operator's
;  procedure: deposit two numbers at 080h and 081h, RUN, STOP, and
;  EXAMINE 082h to see the sum.
;=======================================================================
        ORG     0
LOOP:   LDA     0080H           ; first number
        MOV     B,A
        LDA     0081H           ; second number
        ADD     B
        STA     0082H           ; result
        JMP     LOOP
        ORG     0080H
        DB      5, 3, 0
        END
