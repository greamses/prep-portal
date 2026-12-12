// ══════════════════════════════════════════════
//  modules/words-pills.js — word pill, punctuation pill,
//  word join, 3-word join
// ══════════════════════════════════════════════
(function () {
  if (typeof Blockly === 'undefined') return;

  // ═══════════ WORD PILL ═══════════
  Blockly.Blocks['eng_word'] = {
    init: function () {
      this.appendDummyInput().appendField(new Blockly.FieldTextInput('word'), 'TEXT');
      this.setOutput(true, 'ENG_WORD');
      this.setColour('#546E7A');
      this.setInputsInline(true);
      this.setTooltip("I'm a custom word! Type anything you want into me.");
    },
    onchange: function () {
      if (!this.workspace || this.workspace.isDragging()) return;
      const val = this.getFieldValue('TEXT');
      if (!val || val.trim() === '') {
        this.setWarningText("Word pill cannot be entirely empty!");
      } else {
        this.setWarningText(null);
      }
    }
  };

  // ═══════════ PUNCTUATION PILL ═══════════
  Blockly.Blocks['eng_punctuation_pill'] = {
    init: function () {
      this.appendDummyInput().appendField(new Blockly.FieldDropdown([
        [",", ","], [".", "."], ["!", "!"], ["?", "?"],
        [";", ";"], [":", ":"], ["—", "—"], ["...", "..."],
        ["(", "("], [")", ")"], ["\"", "\""], ["'", "'"]
      ]), 'MARK');
      this.setOutput(true, 'ENG_WORD');
      this.setColour('#FB8C00');
      this.setInputsInline(true);
      this.setTooltip("Snap me into an input to add a pause, stop, or special formatting.");
    }
  };

  // ═══════════ FREE STACK BLOCK ═══════════
  // A plain stack piece with one open slot that takes ANY pill (a word,
  // a joined phrase, a noun, a subject …), so pills can go straight into
  // a sentence's stack without a clause around them.
  Blockly.Blocks['eng_free'] = {
    init: function () {
      this.appendValueInput('PILL').appendField('free');
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setInputsInline(true);
      this.setColour('#78909C');
      this.setTooltip('A free piece for your stack: snap any pill into it and it joins the sentence just as it is.');
    },
    onchange: function () {
      if (!this.workspace || this.workspace.isDragging()) return;
      this.setWarningText(this.getInputTargetBlock('PILL') ? null : 'Snap any pill into me.');
    }
  };

  // ═══════════ CAPITALIZE PILL ═══════════
  // Wraps any word pill (or a joined phrase) and fixes its capitals:
  // "lagos" → "Lagos", "port harcourt" → "Port Harcourt", "waec" → "WAEC".
  Blockly.Blocks['eng_capitalize'] = {
    init: function () {
      this.appendValueInput('WORD')
        .setCheck('ENG_WORD')
        .appendField(new Blockly.FieldDropdown([
          ['Capital first', 'first'],
          ['Capital Every Word', 'words'],
          ['ALL CAPITALS', 'all'],
          ['no capitals', 'none']
        ]), 'HOW');
      this.setOutput(true, 'ENG_WORD');
      this.setColour('#00897B');
      this.setInputsInline(true);
      this.setTooltip("Snap a word inside to fix its capital letters: names of people and places (Lagos, Port Harcourt), short forms (WAEC), or all small letters.");
    },
    onchange: function () {
      if (!this.workspace || this.workspace.isDragging()) return;
      this.setWarningText(this.getInputTargetBlock('WORD') ? null : 'Snap a word inside me to change its capitals.');
    }
  };

  // ═══════════ WORD JOIN ═══════════
  Blockly.Blocks['eng_word_join'] = {
    init: function () {
      this.appendValueInput('A').setCheck('ENG_WORD');
      this.appendDummyInput().appendField('+');
      this.appendValueInput('B').setCheck('ENG_WORD');
      this.setOutput(true, 'ENG_WORD');
      this.setColour('#455A64');
      this.setInputsInline(true);
      this.setTooltip("I snap two word pills together into a single phrase unit.");
    },
    onchange: function () {
      if (!this.workspace || this.workspace.isDragging()) return;
      if (!this.getInputTargetBlock('A') || !this.getInputTargetBlock('B')) {
        this.setWarningText("Please attach blocks to both sides to join them.");
      } else {
        this.setWarningText(null);
      }
    }
  };

  // ═══════════ 3‑WORD JOIN ═══════════
  Blockly.Blocks['eng_word_join3'] = {
    init: function () {
      this.appendValueInput('A').setCheck('ENG_WORD');
      this.appendDummyInput().appendField('+');
      this.appendValueInput('B').setCheck('ENG_WORD');
      this.appendDummyInput().appendField('+');
      this.appendValueInput('C').setCheck('ENG_WORD');
      this.setOutput(true, 'ENG_WORD');
      this.setColour('#607D8B');
      this.setInputsInline(true);
      this.setTooltip("I snap three word pills together into a single unit!");
    },
    onchange: function () {
      if (!this.workspace || this.workspace.isDragging()) return;
      if (!this.getInputTargetBlock('A') || !this.getInputTargetBlock('B') || !this.getInputTargetBlock('C')) {
        this.setWarningText("Please attach blocks to all three slots to join them together.");
      } else {
        this.setWarningText(null);
      }
    }
  };
})();