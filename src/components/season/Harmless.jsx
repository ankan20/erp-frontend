"use client";

import { Component } from "react";

/** Decoration only: if something in here ever breaks, it disappears and the app carries on. */
export default class Harmless extends Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error) { console.warn("Event decoration switched off:", error); }
  render() { return this.state.broken ? null : this.props.children; }
}
