/* The exam's eight spoken warnings: what each says, and the recording to play.
   Written by scripts/make-exam-warnings.mjs; the page only plays these files and never calls ElevenLabs. */
export const WARNINGS = {
  "no_face": {
    "text": "Please keep your face in view of the camera.",
    "url": "/tts-cache/75bab9b0462770e40443822fea7de7a0875d295e.mp3"
  },
  "extra_face": {
    "text": "Only you should be in view. Please ask anyone else to step away.",
    "url": "/tts-cache/a444b72e0f9e056aa6375640446825d191f98e51.mp3"
  },
  "left_page": {
    "text": "You left the exam page. This is not allowed, and it has been recorded.",
    "url": "/tts-cache/1a76407a8c68e38ea836a5a3fd60c322ed72c957.mp3"
  },
  "camera_off": {
    "text": "Your camera has stopped. Please turn it back on to continue.",
    "url": "/tts-cache/20c6d232afc79d30463968d72d496ed558a1fafa.mp3"
  },
  "leave_attempt": {
    "text": "Please do not leave or close the exam page. Finish your paper first.",
    "url": "/tts-cache/1e923ff1cfb65ae1a45e5b62ba8e0ef4eb7b2c39.mp3"
  },
  "second_warning": {
    "text": "This is your second warning. Leaving the exam page is not allowed.",
    "url": "/tts-cache/c8ec751c057798a0e8fd19d424d87a67b0c6bd5a.mp3"
  },
  "final_warning": {
    "text": "This is your final warning. Your teacher will be told.",
    "url": "/tts-cache/6eb1e2640dded74aaf48b25644c638c5b4560b57.mp3"
  },
  "time_low": {
    "text": "One minute left. Please finish your answers.",
    "url": "/tts-cache/7ebea38e64aeec5a533775f1d98ea0f38d862c9d.mp3"
  }
};
