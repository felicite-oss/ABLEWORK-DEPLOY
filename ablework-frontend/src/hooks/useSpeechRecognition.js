import { useState, useEffect, useRef } from 'react';

export default function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);
  
  // This ref tracks if the user intentionally clicked "OFF"
  const manualStopRef = useRef(false); 

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true; // <--- CHANGED TO TRUE
      recognitionRef.current.interimResults = false; 
      recognitionRef.current.lang = 'en-PH'; 
    }
  }, []);

  const startListening = (onResult) => {
    if (!recognitionRef.current) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    manualStopRef.current = false; // Reset this because user clicked "ON"
    setError(null);

    recognitionRef.current.onstart = () => setIsListening(true);
    
    recognitionRef.current.onend = () => {
      // If the browser stops it automatically (e.g., due to a long pause), restart it
      // UNLESS the user explicitly clicked the "OFF" button.
      if (!manualStopRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };
    
    recognitionRef.current.onerror = (event) => {
      // Ignore 'no-speech' errors so it keeps listening
      if (event.error !== 'no-speech') {
        setError(event.error);
        setIsListening(false);
        manualStopRef.current = true; // Stop trying on hard errors
      }
    };

    recognitionRef.current.onresult = (event) => {
      // Get the latest final transcript
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      
      if (finalTranscript && onResult) {
        onResult(finalTranscript);
      }
    };

    try {
      recognitionRef.current.start();
    } catch(e) {
      // Prevents crashing if it's already started
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      manualStopRef.current = true; // Tell the hook the user clicked OFF
      recognitionRef.current.stop();
    }
  };

  return { isListening, error, startListening, stopListening };
}