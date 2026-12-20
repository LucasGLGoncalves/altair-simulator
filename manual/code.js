// Code examples shared by the four languages of the manual (comments in English, as in 1975 listings).
module.exports = {
ml_double: `
        ORG     0
        IN      0FFH            ; read the sense switches A15-A8
        ADD     A               ; A = A + A  (double it)
        STA     0080H           ; store the result at 0080h
        HLT                     ; stop: HLTA lights up
`,
ml_sum: `
        ORG     0
        LXI     H,0080H         ; HL points to the table
        MVI     B,5             ; five numbers
        XRA     A               ; A = 0 (and carry = 0)
LOOP:   ADD     M               ; add the byte HL points to
        INX     H               ; next byte
        DCR     B               ; one less to go
        JNZ     LOOP            ; repeat while B is not zero
        STA     0085H           ; store the sum
        HLT
        ORG     0080H
        DB      1, 2, 3, 4, 5
`,
ml_sub: `
        ORG     0
        LXI     SP,0100H        ; the stack grows down from 0100h
        MVI     A,3
        CALL    TIMES4          ; pushes the return address
        STA     0080H           ; 0080h = 12
        HLT
TIMES4: ADD     A               ; x2
        ADD     A               ; x4
        RET                     ; pops the return address
`,
ml_char: `
        ORG     0
WAIT:   IN      10H             ; 88-2SIO port A status
        ANI     02H             ; bit 1 = transmitter empty?
        JZ      WAIT
        MVI     A,'A'           ; ASCII 101 octal
        OUT     11H             ; send it to the terminal
        HLT
`,
asm_print: `
; PRINT A MESSAGE ON THE TERMINAL (88-2SIO port A)
        ORG     0100H
START:  LXI     SP,0100H        ; stack just below the program
        LXI     H,MSG
        CALL    PUTS
        HLT
; PUTS: print the zero-terminated string at HL
PUTS:   MOV     A,M
        ORA     A               ; zero marks the end
        RZ
        CALL    PUTC
        INX     H
        JMP     PUTS
; PUTC: send the character in A to the terminal
PUTC:   PUSH    PSW
PC1:    IN      10H             ; status
        ANI     02H             ; transmitter empty?
        JZ      PC1
        POP     PSW
        OUT     11H             ; data
        RET
MSG:    DB      'HELLO FROM 8080 ASSEMBLY',0DH,0AH,0
        END     START
`,
asm_hex: `
; PHEX: print A as two hexadecimal digits (uses PUTC)
PHEX:   PUSH    PSW
        RRC                     ; high nibble to the low half
        RRC
        RRC
        RRC
        CALL    NIB
        POP     PSW
NIB:    ANI     0FH             ; keep 4 bits
        ADI     90H             ; the classic DAA trick:
        DAA                     ;   0-9 -> '0'-'9'
        ACI     40H             ;   10-15 -> 'A'-'F'
        DAA
        JMP     PUTC
`,
asm_mul: `
; MUL8: HL = B * C  (unsigned 8 x 8 -> 16 bits, shift and add)
MUL8:   LXI     H,0
        MOV     E,C
        MVI     D,0             ; DE = multiplicand
ML1:    MOV     A,B
        ORA     A               ; also clears the carry
        RZ                      ; no more bits in the multiplier
        RAR                     ; lowest bit -> carry
        MOV     B,A
        JNC     ML2
        DAD     D               ; bit was 1: add the multiplicand
ML2:    XCHG
        DAD     H               ; multiplicand * 2
        XCHG
        JMP     ML1
`,
asm_add16: `
        LHLD    NUM1            ; HL = first 16-bit number
        XCHG                    ; DE = HL
        LHLD    NUM2            ; HL = second number
        DAD     D               ; HL = HL + DE, carry = overflow
        SHLD    RESULT
`,
asm_bcd: `
        MVI     A,47H           ; BCD 47
        ADI     38H             ; binary sum: 7Fh
        DAA                     ; decimal adjust: 85h = BCD 85
`,
asm_sort: `
; BUBBLE SORT of N bytes at TABLE (ascending)
        ORG     0100H
SORT:   MVI     C,N-1           ; at most N-1 passes
PASS:   LXI     H,TABLE
        MOV     B,C             ; comparisons in this pass
        MVI     D,0             ; "something was swapped" flag
CMPL:   MOV     A,M
        INX     H
        CMP     M               ; compare with the next byte
        JC      NOSW            ; A < next: in order
        JZ      NOSW            ; equal: in order
        MOV     E,M             ; swap the two bytes
        MOV     M,A
        DCX     H
        MOV     M,E
        INX     H
        MVI     D,1
NOSW:   DCR     B
        JNZ     CMPL
        MOV     A,D
        ORA     A
        JZ      DONE            ; a pass without swaps: sorted
        DCR     C
        JNZ     PASS
DONE:   HLT
N       EQU     8
TABLE:  DB      42,7,99,3,15,64,8,1
        END     SORT
`,
asm_int: `
; INTERRUPT ECHO: the 88-2SIO interrupts the CPU on every key.
; Without a vector board the Altair answers with RST 7 (address 0038h).
        ORG     0038H
        JMP     ISR
        ORG     0100H
START:  LXI     SP,0200H
        MVI     A,03H           ; reset the 6850
        OUT     10H
        MVI     A,91H           ; 8 bits, 2 stops, /16, receive interrupt on
        OUT     10H
        EI
        LXI     H,0
LOOP:   INX     H               ; the main program just counts
        SHLD    0080H
        JMP     LOOP
ISR:    PUSH    PSW
        IN      11H             ; read the key: clears the request
        OUT     11H             ; echo it
        POP     PSW
        EI                      ; the CPU disabled interrupts on entry
        RET
        END     START
`,
asm_vdm: `
; WRITE TEXT STRAIGHT INTO THE VDM-1 VIDEO MEMORY
        ORG     0100H
        XRA     A
        OUT     0C8H            ; VDM-1 control: no scroll, no blanking
        LXI     H,0CC00H        ; first character of the screen
        LXI     D,TEXT
COPY:   LDAX    D
        ORA     A
        JZ      DONE
        MOV     M,A             ; a store into memory = a character on screen
        INX     H
        INX     D
        JMP     COPY
DONE:   HLT
TEXT:   DB      'WRITTEN DIRECTLY INTO VIDEO MEMORY',0
        END
`,
asm_lpt: `
; LPUT: send A to the line printer (88-LPC)
LPUT:   PUSH    PSW
LW:     IN      02H             ; status
        ANI     01H             ; bit 0 = ready for a character
        JZ      LW
        POP     PSW
        OUT     03H             ; data
        RET
`,
asm_disk: `
; READ ONE SECTOR: drive 0, track 0, sector 0 -> 0200h (137 bytes)
        ORG     0100H
        XRA     A
        OUT     08H             ; select drive 0
SEEK:   IN      08H
        ANI     40H             ; bit 6 = 0: head on track 0
        JZ      HOME
MW:     IN      08H
        ANI     02H             ; bit 1 = 0: head may move
        JNZ     MW
        MVI     A,02H           ; step out one track
        OUT     09H
        JMP     SEEK
HOME:   MVI     A,04H           ; load the head
        OUT     09H
FIND:   IN      09H             ; sector position
        RRC                     ; bit 0 = 0: start of a sector
        JC      FIND
        ANI     1FH             ; sector number
        JNZ     FIND            ; wait for sector 0
        LXI     H,0200H
        MVI     B,137
RD:     IN      08H
        ORA     A               ; bit 7 = 0: new read data available
        JM      RD
        IN      0AH             ; read the byte
        MOV     M,A
        INX     H
        DCR     B
        JNZ     RD
        HLT
        END
`,
asm_skel: `
; TEMPLATE FOR A NEW PROGRAM
        ORG     0100H           ; start above the loader area
START:  LXI     SP,0100H        ; stack below the program
        ; ... your code ...
        HLT
        END     START
`
};
