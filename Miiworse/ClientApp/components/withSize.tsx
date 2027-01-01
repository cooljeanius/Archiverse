import * as React from 'react';

interface Size {
    width: number | null;
    height: number | null;
}

export interface SizeProps {
    size: Size;
    sizeRef: React.Ref<HTMLDivElement>;
}

export function withSize<P extends SizeProps>(Component: React.ComponentType<P>) {
    return class SizeAware extends React.Component<Omit<P, keyof SizeProps>, Size> {
        state: Size = { width: null, height: null };
        private element: HTMLDivElement | null = null;
        private observer: ResizeObserver | null = null;

        componentDidMount() {
            this.observer = new ResizeObserver(this.measure);
            if (this.element) {
                this.observer.observe(this.element);
                this.measure();
            }
        }

        componentWillUnmount() {
            if (this.observer) {
                this.observer.disconnect();
                this.observer = null;
            }
        }

        private setElement = (element: HTMLDivElement | null) => {
            if (this.element === element) return;
            if (this.observer && this.element) this.observer.unobserve(this.element);
            this.element = element;
            if (this.observer && element) {
                this.observer.observe(element);
                this.measure();
            }
        };

        private measure = () => {
            if (!this.observer || !this.element) return;
            const { width, height } = this.element.getBoundingClientRect();
            if (width !== this.state.width || height !== this.state.height) {
                this.setState({ width, height });
            }
        };

        render() {
            return React.createElement(Component, {
                ...this.props,
                size: this.state,
                sizeRef: this.setElement
            } as P);
        }
    };
}
