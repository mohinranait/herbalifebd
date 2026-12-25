'use client';
import { FC, useMemo } from "react";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";

type Props = {
  value: string;
  callBack: (value: string) => void;
  placeholder?: string;
};

/** How the editor writes a text with nothing in it. */
const EMPTY = "<p></p>";

const QuillEditor: FC<Props> = ({ value, callBack,placeholder="Write here..." }) => {
  const modules = useMemo(() => {
    return {
      clipboard: {
        matchVisual: false,
      },
      toolbar: [
        [{ header: [1, 2, 3, 4, 5, 6, false] }],
        ["bold", "italic", "underline", "strike"],
        [
          { list: "ordered" },
          { list: "bullet" },
          { indent: "-1" },
          { indent: "+1" },
        ],
        ["link", "image"],
        [{ align: [] }],
        [{ color: [] }, { background: [] }],
        ["clean"],
      ],
    };
  }, []);

  /**
   * The editor also reports a change when it starts up empty, which can be just after the
   * form got its saved text. Only a person can empty the text, or that would erase it.
   */
  const handleChange = (content: string, source: string) => {
    if (content !== EMPTY) callBack(content);
    else if (source === "user") callBack("");
  };

  return (
    <div className="">
      <ReactQuill
        theme="snow"
        placeholder={placeholder}
        value={value || EMPTY}
        onChange={(content, _delta, source) => handleChange(content, source)}
        modules={modules}
        className="quill-editor"
      />
    </div>
  );
};

export default QuillEditor;