"use client";
import type {ReactNode,Ref} from 'react';
import Scenery from './scenery';
import RainParticles from './rain-particles';
import './scenery.css';
import './home-hero.css';
import '../weather/dynamic-sky.css';
/** Shared home composition; data, storage and permissions stay with each caller. */
export default function HomeHeroView({heroRef,period,kind,dateLabel,weather,profile,momentum,greeting,mentor,weekLabel,week}:{heroRef?:Ref<HTMLElement>;period:string;kind:string;dateLabel:string;weather:ReactNode;profile:ReactNode;momentum:ReactNode;greeting:ReactNode;mentor:ReactNode;weekLabel:string;week:ReactNode}){
 return <section ref={heroRef} className="home-hero" data-period={period} data-weather={kind} aria-labelledby="home-hero-greeting">
  <div className="home-hero-sky" aria-hidden="true"><span className="hh-glow"/><span className="hh-stars"/><span className="hh-meteor"/><span className="hh-cloud hh-c1"/><span className="hh-cloud hh-c2"/><span className="hh-cloud hh-c3"/><Scenery className="hh-scenery" animated/><span className="hh-mist"/><span className="fx-bokeh hh-bokeh">{Array.from({length:10},(_,i)=><i key={i}/>)}</span><RainParticles/><span className="hh-snow"/><span className="hh-snow hh-snow2"/><span className="hh-fog"/></div>
  <span className="hh-ground" aria-hidden="true"/>
  <div className="home-hero-top"><p className="home-hero-date v2-num">{dateLabel}</p><div className="home-hero-weather">{weather}</div></div>
  <div className="home-hero-profile">{profile}</div>{momentum}<div className="home-hero-head">{greeting}</div>{mentor}
  <div className="home-hero-week" aria-label={weekLabel}>{week}</div>
 </section>;
}
