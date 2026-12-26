export const PRESETS = {
    dlatch: `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<project source="2.7.1" version="1.0">
  <circuit name="Latch D (Logisim)">
    <comp lib="0" loc="(120,140)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="D"/>
    </comp>
    <comp lib="0" loc="(230,230)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="W"/>
    </comp>
    <comp lib="1" loc="(210,330)" name="NOT Gate"/>
    <comp lib="1" loc="(350,160)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(350,310)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(520,180)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(520,290)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="0" loc="(620,180)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="Q"/>
    </comp>
    <comp lib="0" loc="(620,290)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="Q'"/>
    </comp>
    <wire from="(120,140)" to="(150,140)"/>
    <wire from="(150,140)" to="(290,140)"/>
    <wire from="(150,140)" to="(150,330)"/>
    <wire from="(150,330)" to="(180,330)"/>
    <wire from="(210,330)" to="(290,330)"/>
    <wire from="(230,230)" to="(260,230)"/>
    <wire from="(260,230)" to="(260,180)"/>
    <wire from="(260,180)" to="(290,180)"/>
    <wire from="(260,230)" to="(260,290)"/>
    <wire from="(260,290)" to="(290,290)"/>
    <wire from="(350,160)" to="(460,160)"/>
    <wire from="(350,310)" to="(460,310)"/>
    <wire from="(520,180)" to="(560,180)"/>
    <wire from="(560,180)" to="(620,180)"/>
    <wire from="(560,180)" to="(560,230)"/>
    <wire from="(560,230)" to="(420,230)"/>
    <wire from="(420,230)" to="(420,270)"/>
    <wire from="(420,270)" to="(460,270)"/>
    <wire from="(520,290)" to="(560,290)"/>
    <wire from="(560,290)" to="(620,290)"/>
    <wire from="(560,290)" to="(560,250)"/>
    <wire from="(560,250)" to="(440,250)"/>
    <wire from="(440,250)" to="(440,200)"/>
    <wire from="(440,200)" to="(460,200)"/>
  </circuit>
</project>`,

    halfadder: `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<project source="2.7.1" version="1.0">
  <circuit name="Meio Somador (Half Adder)">
    <comp lib="0" loc="(120,140)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="A"/>
    </comp>
    <comp lib="0" loc="(120,220)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="B"/>
    </comp>
    <comp lib="1" loc="(320,160)" name="XOR Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(310,270)" name="AND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="0" loc="(420,160)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="S"/>
    </comp>
    <comp lib="0" loc="(420,270)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="C"/>
    </comp>
    <wire from="(120,140)" to="(180,140)"/>
    <wire from="(180,140)" to="(260,140)"/>
    <wire from="(180,140)" to="(180,250)"/>
    <wire from="(180,250)" to="(260,250)"/>
    <wire from="(120,220)" to="(210,220)"/>
    <wire from="(210,220)" to="(210,180)"/>
    <wire from="(210,180)" to="(260,180)"/>
    <wire from="(210,220)" to="(210,290)"/>
    <wire from="(210,290)" to="(260,290)"/>
    <wire from="(320,160)" to="(420,160)"/>
    <wire from="(310,270)" to="(420,270)"/>
  </circuit>
</project>`,

    nandnor: `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<project source="2.7.1" version="1.0">
  <circuit name="Portas NAND + NOR">
    <comp lib="0" loc="(120,140)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="A"/>
    </comp>
    <comp lib="0" loc="(120,240)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="B"/>
    </comp>
    <comp lib="1" loc="(310,160)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(310,280)" name="NOR Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="0" loc="(410,160)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="NAND"/>
    </comp>
    <comp lib="0" loc="(410,280)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="NOR"/>
    </comp>
    <wire from="(120,140)" to="(180,140)"/>
    <wire from="(180,140)" to="(250,140)"/>
    <wire from="(180,140)" to="(180,260)"/>
    <wire from="(180,260)" to="(250,260)"/>
    <wire from="(120,240)" to="(210,240)"/>
    <wire from="(210,240)" to="(210,180)"/>
    <wire from="(210,180)" to="(250,180)"/>
    <wire from="(210,240)" to="(210,300)"/>
    <wire from="(210,300)" to="(250,300)"/>
    <wire from="(310,160)" to="(410,160)"/>
    <wire from="(310,280)" to="(410,280)"/>
  </circuit>
</project>`,

    fulladder: `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<project source="2.7.1" version="1.0">
  <circuit name="Somador Completo (2x Meio Somador)">
    <comp lib="0" loc="(100,140)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="A"/>
    </comp>
    <comp lib="0" loc="(100,180)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="B"/>
    </comp>
    <comp lib="0" loc="(100,260)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="Cin"/>
    </comp>
    <comp loc="(250,140)" name="Meio Somador"/>
    <comp loc="(420,160)" name="Meio Somador"/>
    <comp lib="1" loc="(550,240)" name="OR Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="0" loc="(630,160)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="S"/>
    </comp>
    <comp lib="0" loc="(630,240)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="Cout"/>
    </comp>
    <wire from="(100,140)" to="(190,140)"/>
    <wire from="(100,180)" to="(190,180)"/>
    <wire from="(250,140)" to="(310,140)"/>
    <wire from="(310,140)" to="(310,160)"/>
    <wire from="(310,160)" to="(360,160)"/>
    <wire from="(100,260)" to="(330,260)"/>
    <wire from="(330,260)" to="(330,200)"/>
    <wire from="(330,200)" to="(360,200)"/>
    <wire from="(420,160)" to="(630,160)"/>
    <wire from="(420,200)" to="(470,200)"/>
    <wire from="(470,200)" to="(470,220)"/>
    <wire from="(470,220)" to="(500,220)"/>
    <wire from="(250,180)" to="(290,180)"/>
    <wire from="(290,180)" to="(290,280)"/>
    <wire from="(290,280)" to="(470,280)"/>
    <wire from="(470,280)" to="(470,260)"/>
    <wire from="(470,260)" to="(500,260)"/>
    <wire from="(550,240)" to="(630,240)"/>
  </circuit>
  <circuit name="Meio Somador">
    <comp lib="0" loc="(120,140)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="A"/>
    </comp>
    <comp lib="0" loc="(120,220)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="B"/>
    </comp>
    <comp lib="1" loc="(320,160)" name="XOR Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(310,270)" name="AND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="0" loc="(420,160)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="S"/>
    </comp>
    <comp lib="0" loc="(420,270)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="C"/>
    </comp>
    <wire from="(120,140)" to="(180,140)"/>
    <wire from="(180,140)" to="(260,140)"/>
    <wire from="(180,140)" to="(180,250)"/>
    <wire from="(180,250)" to="(260,250)"/>
    <wire from="(120,220)" to="(210,220)"/>
    <wire from="(210,220)" to="(210,180)"/>
    <wire from="(210,180)" to="(260,180)"/>
    <wire from="(210,220)" to="(210,290)"/>
    <wire from="(210,290)" to="(260,290)"/>
    <wire from="(320,160)" to="(420,160)"/>
    <wire from="(310,270)" to="(420,270)"/>
  </circuit>
</project>`,

    reg2bit: `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<project source="2.7.1" version="1.0">
  <circuit name="Registo 2-Bits (2x Latch D)">
    <comp lib="0" loc="(100,120)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="D0"/>
    </comp>
    <comp lib="0" loc="(100,240)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="D1"/>
    </comp>
    <comp lib="0" loc="(100,180)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="W"/>
    </comp>
    <comp loc="(300,120)" name="Latch D"/>
    <comp loc="(300,240)" name="Latch D"/>
    <comp lib="0" loc="(420,120)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="Q0"/>
    </comp>
    <comp lib="0" loc="(420,240)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="Q1"/>
    </comp>
    <wire from="(100,120)" to="(240,120)"/>
    <wire from="(100,240)" to="(240,240)"/>
    <wire from="(100,180)" to="(180,180)"/>
    <wire from="(180,180)" to="(180,160)"/>
    <wire from="(180,160)" to="(240,160)"/>
    <wire from="(180,180)" to="(180,280)"/>
    <wire from="(180,280)" to="(240,280)"/>
    <wire from="(300,120)" to="(420,120)"/>
    <wire from="(300,240)" to="(420,240)"/>
  </circuit>
  <circuit name="Latch D">
    <comp lib="0" loc="(120,140)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="D"/>
    </comp>
    <comp lib="0" loc="(230,230)" name="Pin">
      <a name="tristate" val="false"/>
      <a name="label" val="W"/>
    </comp>
    <comp lib="1" loc="(210,330)" name="NOT Gate"/>
    <comp lib="1" loc="(350,160)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(350,310)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(520,180)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="1" loc="(520,290)" name="NAND Gate">
      <a name="inputs" val="2"/>
    </comp>
    <comp lib="0" loc="(620,180)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="Q"/>
    </comp>
    <comp lib="0" loc="(620,290)" name="Pin">
      <a name="facing" val="west"/>
      <a name="output" val="true"/>
      <a name="label" val="Q'"/>
    </comp>
    <wire from="(120,140)" to="(150,140)"/>
    <wire from="(150,140)" to="(290,140)"/>
    <wire from="(150,140)" to="(150,330)"/>
    <wire from="(150,330)" to="(180,330)"/>
    <wire from="(210,330)" to="(290,330)"/>
    <wire from="(230,230)" to="(260,230)"/>
    <wire from="(260,230)" to="(260,180)"/>
    <wire from="(260,180)" to="(290,180)"/>
    <wire from="(260,230)" to="(260,290)"/>
    <wire from="(260,290)" to="(290,290)"/>
    <wire from="(350,160)" to="(460,160)"/>
    <wire from="(350,310)" to="(460,310)"/>
    <wire from="(520,180)" to="(560,180)"/>
    <wire from="(560,180)" to="(620,180)"/>
    <wire from="(560,180)" to="(560,230)"/>
    <wire from="(560,230)" to="(420,230)"/>
    <wire from="(420,230)" to="(420,270)"/>
    <wire from="(420,270)" to="(460,270)"/>
    <wire from="(520,290)" to="(560,290)"/>
    <wire from="(560,290)" to="(620,290)"/>
    <wire from="(560,290)" to="(560,250)"/>
    <wire from="(560,250)" to="(440,250)"/>
    <wire from="(440,250)" to="(440,200)"/>
    <wire from="(440,200)" to="(460,200)"/>
  </circuit>
</project>`
};
