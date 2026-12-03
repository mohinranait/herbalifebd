'use client'
import { useGetAppSettingQuery } from '@/redux/service/setting'
import Image from 'next/image';
import Link from 'next/link';
import React from 'react'

const HeaderLogo = () => {
  const {data:appSetting} = useGetAppSettingQuery()
  const logo = appSetting?.logo;
  const siteName = appSetting?.siteName;
  return (
    <Link href={'/'} className="inline-flex items-center shrink-0">
      {logo ? (
        <Image
          src={logo}
          width={260}
          height={56}
          alt={siteName || "Logo"}
          style={{ width: "auto" }}
          className="h-9 sm:h-11 md:h-12 w-auto max-w-[165px] sm:max-w-[220px] md:max-w-[260px] object-contain object-left"
          priority
        />
      ) : (
        <span className="text-xl sm:text-2xl font-bold text-foreground whitespace-nowrap">
          {siteName || "Logo"}
        </span>
      )}
    </Link>
  )
}

export default HeaderLogo