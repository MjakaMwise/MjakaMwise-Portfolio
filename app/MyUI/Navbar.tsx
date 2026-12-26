"use client";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  MobileNav,
  MobileNavHeader,
  MobileNavMenu,
  MobileNavToggle,
  NavBody,
  NavItems,
  NavLink,
  Navbar,
  NavbarLogo,
} from "@/components/ui/resizable-navbar";
import { site } from "@/lib/site";

// The chapters of the home page that the bar names, and the full list, which is a page of its own.
const chapters = [
  { name: "Work", id: "work" },
  { name: "About", id: "about" },
  { name: "Contact", id: "contact" },
];
const list = { name: "All projects", link: "/projects" };

export function NavBar() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  const path = usePathname();
  // On the home page a chapter is "#work". From any other page the link has to name the page too.
  const home = path === "/" ? "" : "/";
  const [work, ...rest] = chapters.map(({ name, id }) => ({ name, link: `${home}#${id}` }));
  const navItems: { name: string; link: string; current?: boolean }[] = [work, { ...list, current: path === list.link }, ...rest];
  const logo = home || "#top";

  return (
    <Navbar>
      <NavBody>
        <NavbarLogo href={logo}>{site.handle}</NavbarLogo>
        <NavItems items={navItems} />
      </NavBody>
      <MobileNav>
        <MobileNavHeader>
          <NavbarLogo href={logo}>{site.handle}</NavbarLogo>
          <MobileNavToggle isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
        </MobileNavHeader>
        <MobileNavMenu isOpen={isOpen} onClose={close}>
          {navItems.map((item) => (
            <NavLink
              key={item.link}
              href={item.link}
              aria-current={item.current ? "page" : undefined}
              onClick={close}
              className="display-sm block w-full py-2 text-3xl decoration-[3px] underline-offset-[6px] aria-[current=page]:underline"
            >
              {item.name}
            </NavLink>
          ))}
        </MobileNavMenu>
      </MobileNav>
    </Navbar>
  );
}
