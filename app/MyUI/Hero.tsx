import Image from "next/image";
import portrait from "@/app/assets/Mash001.png";
import { site } from "@/lib/site";
import { RobotArm } from "./RobotArm";

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden bg-[var(--marigold)]">
      <div className="wrap grid min-h-svh grid-rows-[auto_1fr] pt-28 lg:grid-cols-[1.05fr_1fr] lg:grid-rows-1 lg:pt-20">
        <div className="relative z-10 self-center lg:pb-16">
          <h1 className="display text-[clamp(3.1rem,8.4vw,7.75rem)]">
            Marshall
            <br />
            Israel
          </h1>
          <p className="mt-6 max-w-[34ch] text-xl leading-snug font-medium text-pretty sm:text-2xl">
            Full-stack developer in Nairobi. I build web apps, 3D scenes and the
            occasional robot.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#work" className="btn btn-solid">See my work</a>
            <a href="#contact" className="btn btn-line">Get in touch</a>
          </div>
        </div>
        <div className="relative mx-auto mt-8 aspect-[640/600] w-full max-w-[640px] self-end lg:mt-0 lg:-ml-28 lg:w-[calc(100%+7rem)] lg:max-w-none">
          <RobotArm className="absolute inset-0 h-full w-full overflow-visible" />
          <Image
            src={portrait}
            alt={`${site.name} winking with tongue out`}
            priority
            sizes="(min-width: 1024px) 400px, 60vw"
            className="absolute right-0 bottom-0 w-[61%] select-none"
            draggable={false}
          />
        </div>
      </div>
    </section>
  );
}
