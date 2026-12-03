
import Image from 'next/image';
import Link from 'next/link';

const FooterLogo = ({logo,siteName}:{logo?:string;siteName?:string}) => {
  return (
    <Link href={'/'} className="inline-flex items-center">
      {logo ? (
        <Image
          src={logo}
          width={260}
          height={60}
          alt={siteName || "Logo"}
          style={{ width: "auto" }}
          className="h-11 sm:h-12 w-auto max-w-[260px] object-contain object-left"
        />
      ) : (
        <span className="text-2xl font-bold text-white">{siteName || "Logo"}</span>
      )}
    </Link>
  )
}

export default FooterLogo