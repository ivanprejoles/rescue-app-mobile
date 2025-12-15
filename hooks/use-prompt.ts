import { useState } from "react";

export const usePrompt = () => {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [resolver, setResolver] =
    useState<((value: string | null) => void) | null>(null);

  const ask = (msg: string) => {
    setMessage(msg);
    setVisible(true);

    return new Promise<string | null>((resolve) => {
      setResolver(() => resolve);
    });
  };

  const confirm = (value: string) => {
    setVisible(false);
    resolver && resolver(value);
  };

  const cancel = () => {
    setVisible(false);
    resolver && resolver(null);
  };

  return {
    ask,
    promptProps: { visible, message, confirm, cancel }
  };
};
