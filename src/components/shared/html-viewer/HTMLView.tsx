

import { cn } from "@/lib/utils";
import "./html-view.css";
type Props = {
  htmlText: string ;
  className?:string;
}
const ViewHTML = ({ htmlText, className, ...props }:Props) => {
  const cleanHtml = htmlText
    .replace(/style="[^"]*"/g, "")
    // The editor saves many spaces as &nbsp;, which would make lines break inside words
    .replace(/&nbsp;|\u00a0/g, " ")
    // Pictures further down the text load when the visitor gets there
    .replace(/<img (?![^>]*\bloading=)/g, '<img loading="lazy" decoding="async" ') as string | TrustedHTML;

	return cleanHtml ? (
		<div
			className={cn("view-html prose prose-slate dark:prose-invert max-w-none prose-headings:font-semibold prose-headings:text-slate-800 prose-p:text-slate-600 prose-li:text-slate-600 prose-strong:text-slate-800 prose-ul:list-disc prose-ul:pl-4", className)}
			dangerouslySetInnerHTML={{ __html: cleanHtml }}
			{...props}
		/>
	) : null;
};


export default ViewHTML