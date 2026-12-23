'use client';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import React from 'react';
import Image from 'next/image';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import { useGetSlidersQuery } from '@/redux/service/sliders';
import { useGetAppSettingQuery } from '@/redux/service/setting';

const HeroSection = () => {
  const { data } = useGetSlidersQuery(`page=1&limit=10&isDelete=false&status=true`);
  const { data: appSetting } = useGetAppSettingQuery();
  const isBanner = appSetting?.features?.bannerSlider;

  // Filter valid sliders only
  const validSliders = React.useMemo(() => {
    return data?.data?.filter((slide) => {
      if (!slide || !slide.sliderType) return false;
      if (slide.sliderType === 'directImage') {
        return slide.image;
      }
      return !!slide.title?.trim();
    }) || [];
  }, [data?.data]);



  return (
    <section className="pt-2 md:pt-4">
      <div className="container px-2 md:px-4 mx-auto">
        {/* Slider */}
        {validSliders.length > 0 && isBanner && (
          <div className="relative group rounded-2xl overflow-hidden border border-slate-200">
            <Carousel
              plugins={[
                Autoplay({
                  delay: 3500,
                  stopOnInteraction: false,
                }),
              ]}
              opts={{
                align: "start",
                loop: true,
              }}
              className="w-full"
            >
              <CarouselContent>
                {validSliders.map((slide) => {
                  const hasLink = !!slide.link?.trim();

                  if (slide.sliderType === 'directImage') {
                    return (
                      <CarouselItem key={slide.id}>
                        <div className="relative h-44 sm:h-64 md:h-80 lg:h-96 xl:h-[460px] w-full overflow-hidden rounded-2xl bg-slate-100">
                          {slide.image && (
                            <Image
                              src={slide.image}
                              alt={slide.title || "Slider Image"}
                              width={1600}
                              height={700}
                              className="object-cover w-full h-full"
                              priority
                            />
                          )}
                          {hasLink && (
                            <Link
                              href={slide.link || '/'}
                              className="absolute inset-0 z-10"
                              aria-label={slide.title}
                            />
                          )}
                        </div>
                      </CarouselItem>
                    );
                  }

                  const isWithImage = slide.sliderType === 'withImage';

                  return (
                    <CarouselItem key={slide.id}>
                      <div
                        className={`relative h-44 sm:h-64 md:h-80 lg:h-96 xl:h-[460px] flex items-center rounded-2xl overflow-hidden
                          ${isWithImage
                            ? 'bg-cover bg-center'
                            : 'bg-linear-to-r from-slate-900 to-slate-800'}`}
                        style={
                          isWithImage && slide.image
                            ? { backgroundImage: `url(${slide.image})` }
                            : undefined
                        }
                      >
                        {isWithImage && <div className="absolute inset-0 bg-black/40 backdrop-blur-[0.5px]" />}

                        <div className="mx-auto px-6 relative z-10 text-center">
                          <h2 className="text-xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-bold mb-2 md:mb-4 text-white">
                            {slide.title}
                          </h2>

                          {slide.description && (
                            <p className="text-xs sm:text-sm md:text-base lg:text-lg mb-4 text-white/90 max-w-2xl mx-auto">
                              {slide.description}
                            </p>
                          )}

                          {slide.buttonName && hasLink && (
                            <Link href={slide.link || '/'}>
                              <Button
                                size="lg"
                                className="bg-brand hover:bg-brand-hover text-brand-foreground font-semibold px-6 py-2 rounded-xl"
                              >
                                {slide.buttonName}
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    </CarouselItem>
                  );
                })}
              </CarouselContent>

              {validSliders.length > 1 && (
                <>
                  <CarouselPrevious className="left-3 md:left-6 bg-white/90 hover:bg-brand hover:text-brand-foreground hover:border-brand text-slate-800 border border-slate-200 h-9 w-9 md:h-11 md:w-11 opacity-0 group-hover:opacity-100 transition-all" />
                  <CarouselNext className="right-3 md:right-6 bg-white/90 hover:bg-brand hover:text-brand-foreground hover:border-brand text-slate-800 border border-slate-200 h-9 w-9 md:h-11 md:w-11 opacity-0 group-hover:opacity-100 transition-all" />
                </>
              )}
            </Carousel>
          </div>
        )}

      </div>
    </section>
  );
};

export default HeroSection;
