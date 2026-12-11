// Backend API base URL — your Render backend URL
const API_BASE = 'https://m01039337-after-school-onrender-com.onrender.com';

// Create the Vue application and connect it to the #app element.
let webstore = new Vue({
    el: '#app',
    data: {
        // Reactive state shared by the lesson list, cart, and checkout views.
        currentView: 'main', // Active screen: lesson catalogue, cart, or checkout.
        sitename: 'After School Hub',
        loading: true, // True while lessons are being fetched from the backend
        // Customer and delivery information bound to the checkout form.
        // firstName and lastName are derived from name by the watcher below.
        order: {
            name: '',
            phone: '',
            firstName: '',
            lastName: '',
            address: '',
            city: '',
            country: '',
            zip: ''
        },
        // Country codes used as select values; their labels are shown to the customer.
        country: {
            ENG: 'England',
            SCT: 'Scotland',
            WLS: 'Wales',
            NIR: 'Northern Ireland'
        },
        lessons: [], // Lesson catalogue loaded from backend API (GET /lessons)
        instructors: [], // Instructor catalogue loaded from backend API (GET /instructors)
        cart: [], // Stores one product ID per space; repeated IDs represent quantities.
        searchQuery: '',
        sortAttribute: 'title', // Selected attribute to sort by: 'title', 'price', 'spaces', 'subject', 'location', 'instructor'
        sortOrder: 'asc', // Selected order: 'asc' (Alphabetic / Ascending) or 'desc' (Reverse / Descending)
        selectedSubject: 'all', // Filter: 'all' or specific subject name
        selectedLocation: 'all', // Filter: 'all' or specific location name
        selectedInstructor: 'all', // Filter: 'all' or specific instructor name
        selectedInstructorId: 'all', // Filter: 'all' or specific instructor ID
    },
    // Fetch lessons and instructors from the backend when the app is created.
    created: function() {
        this.fetchLessons();
        this.fetchInstructors();
    },
    // Keep firstName and lastName in sync when the full name changes.
    watch: {
        'order.name': function(val) {
            if (!val) {
                this.order.firstName = '';
                this.order.lastName = '';
                return;
            }
            // Treat the first word as the first name and the remaining words as the last name.
            let parts = val.trim().split(/\s+/);
            this.order.firstName = parts[0] || '';
            this.order.lastName = parts.slice(1).join(' ') || '';
        }
    },
    // Event handlers invoked by buttons in the HTML template.
    methods: {
        // Fetch lessons from the backend API (GET /lessons).
        fetchLessons: function() {
            fetch(`${API_BASE}/lessons`)
                .then(response => response.json())
                .then(data => {
                    this.lessons = data;
                    this.loading = false;
                })
                .catch(error => {
                    console.error('Error fetching lessons:', error);
                    this.loading = false;
                    alert('Failed to load lessons from the server. Please make sure the backend is running.');
                });
        },
        // Fetch instructors from the backend API (GET /instructors)
        fetchInstructors: function() {
            fetch(`${API_BASE}/instructors`)
                .then(response => response.json())
                .then(data => {
                    this.instructors = data;
                })
                .catch(error => {
                    console.error('Error fetching instructors:', error);
                });
        },
        // Open the cart from the catalogue when it is non-empty; otherwise return to the catalogue.
        toggleCart: function() {
            if (this.currentView === 'main') {
                if (this.cart.length > 0) {
                    this.currentView = 'cart';
                }
            } else {
                this.currentView = 'main';
            }
        },
        // Retained helper that delegates to the cart toggle behaviour.
        showCheckout: function() {
            this.toggleCart();
        },
        // Add one instance of a product only when inventory permits it.
        addToCart: function(product) {
            if (this.canAddToCart(product)) {
                this.cart.push(product.id);
            }
        },
        // Remove a single occurrence of this product ID from the cart.
        removeFromCart: function(product) {
            let index = this.cart.indexOf(product.id);
            if (index !== -1) {
                this.cart.splice(index, 1);
            }
            if (this.cart.length === 0) {
                this.currentView = 'cart';
            }
        },
        // Remove every occurrence of this product ID, regardless of its quantity.
        removeAllFromCart: function(product) {
            this.cart = this.cart.filter(function(id) {
                return id !== product.id;
            });
            if (this.cart.length === 0) {
                this.currentView = 'cart';
            }
        },
        // Prevent the cart quantity from exceeding the product's available inventory.
        canAddToCart: function(product) {
            return product.space > this.cartCount(product.id);
        },
        // Count how many spaces for a particular product are currently in the cart.
        cartCount: function(id) {
            let count = 0;
            for (let i = 0; i < this.cart.length; i++) {
                if (this.cart[i] === id) {
                    count++;
                }
            }
            return count;
        },
        // Validate the order, submit it (POST /orders), update lesson spaces (PUT /lessons/:id), and reset the local state.
        submitForm: function() {
            if (this.isOrderValid) {
                const orderData = {
                    name: this.order.name.trim(),
                    phone: this.order.phone.trim(),
                    lessonIds: this.cart,
                    spaces: this.cart.length
                };

                fetch(`${API_BASE}/orders`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(orderData)
                })
                .then(response => response.json())
                .then(data => {
                    // Decrement lesson spaces on the backend via PUT
                    const uniqueIds = [...new Set(this.cart)];
                    const updatePromises = uniqueIds.map(id => {
                        const lesson = this.lessons.find(l => l.id === id);
                        const newSpace = lesson.space - this.cartCount(id);
                        return fetch(`${API_BASE}/lessons/${id}`, {
                            method: 'PUT',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({ space: newSpace })
                        });
                    });

                    return Promise.all(updatePromises);
                })
                .then(() => {
                    alert('Order submitted successfully! Thank you for your purchase.');
                    this.cart = [];
                    this.order.name = '';
                    this.order.phone = '';
                    this.order.firstName = '';
                    this.order.lastName = '';
                    this.order.address = '';
                    this.order.city = '';
                    this.order.country = '';
                    this.order.zip = '';
                    this.currentView = 'main';
                })
                .catch(error => {
                    console.error('Error submitting order:', error);
                    alert('Failed to submit order. Please make sure the backend is running.');
                });
            }
        },
        // Reset all catalogue filter dropdowns to show all lessons.
        resetFilters: function() {
            this.selectedSubject = 'all';
            this.selectedLocation = 'all';
            this.selectedInstructor = 'all';
            this.selectedInstructorId = 'all';
            this.searchQuery = '';
        },
        clearSearch: function() {
            this.searchQuery = '';
        }
    },
    // Derived values are recalculated by Vue when their reactive dependencies change.
    computed: {
        // Compatibility helper: true selects the catalogue, false selects the cart.
        showProduct: {
            get: function() {
                return this.currentView === 'main';
            },
            set: function(val) {
                this.currentView = val ? 'main' : 'cart';
            }
        },
        // Count spaces in the cart, including repeated product IDs.
        cartItemCount: function() {
            return this.cart.length;
        },
        // Build one display row per product, with its quantity and line subtotal.
        cartItems: function() {
            let items = [];
            // Track product IDs already converted into a display row.
            let seen = {};
            for (let i = 0; i < this.cart.length; i++) {
                let id = this.cart[i];
                if (!seen[id]) {
                    seen[id] = true;
                    let product = this.lessons.find(function(p) {
                        return p.id === id;
                    });
                    if (product) {
                        let qty = this.cartCount(id);
                        items.push({
                            lesson: product,
                            quantity: qty,
                            subtotal: product.price * qty
                        });
                    }
                }
            }
            return items;
        },
        // Add the price once for every cart entry, so quantities are included in the total.
        cartTotalPrice: function() {
            let total = 0;
            for (let i = 0; i < this.cart.length; i++) {
                let id = this.cart[i];
                let product = this.lessons.find(function(p) {
                    return p.id === id;
                });
                if (product) {
                    total += product.price;
                }
            }
            return total;
        },
        // Accept alphabetic English letters and spaces; punctuation and digits are rejected.
        isNameValid: function() {
            return /^[A-Za-z\s]+$/.test((this.order.name || '').trim());
        },
        // Accept digits only; this is a format check, not a check that the number exists.
        isPhoneValid: function() {
            return /^[0-9]+$/.test((this.order.phone || '').trim());
        },
        // An order can be placed only with a valid name, valid phone number, and at least one cart entry.
        isOrderValid: function() {
            return this.isNameValid && this.isPhoneValid && this.cart.length > 0;
        },
        // Unique subjects derived reactively from lessons catalogue
        uniqueSubjects: function() {
            let subjects = [];
            for (let i = 0; i < this.lessons.length; i++) {
                let s = this.lessons[i].subject;
                if (s && subjects.indexOf(s) === -1) {
                    subjects.push(s);
                }
            }
            return subjects.sort();
        },
        // Unique locations derived reactively from lessons catalogue
        uniqueLocations: function() {
            let locations = [];
            for (let i = 0; i < this.lessons.length; i++) {
                let loc = this.lessons[i].location;
                if (loc && locations.indexOf(loc) === -1) {
                    locations.push(loc);
                }
            }
            return locations.sort();
        },
        // Unique instructors derived reactively from lessons catalogue
        uniqueInstructors: function() {
            let instructors = [];
            for (let i = 0; i < this.lessons.length; i++) {
                let inst = this.lessons[i].instructor || this.lessons[i].Instructor;
                if (inst && instructors.indexOf(inst) === -1) {
                    instructors.push(inst);
                }
            }
            return instructors.sort();
        },
        // Unique instructors data from instructors catalogue
        uniqueInstructorsData: function() {
            return this.instructors.slice(0).sort((a, b) => a.firstName.localeCompare(b.firstName));
        },
        // Check if any filter is currently active
        isFiltered: function() {
            return this.searchQuery.trim() !== '' ||
                   this.selectedSubject !== 'all' ||
                   this.selectedLocation !== 'all' ||
                   this.selectedInstructor !== 'all' ||
                   this.selectedInstructorId !== 'all';
        },
        // Filter and sort the lessons reactively according to active criteria
        sortedLessons: function() {
            let lessonsArray = this.lessons.slice(0);

            const searchTerm = this.searchQuery.trim().toLowerCase();
            if (searchTerm) {
                lessonsArray = lessonsArray.filter(lesson => {
                    const searchableValues = [
                        lesson.title,
                        lesson.subject,
                        lesson.location,
                        lesson.instructor || lesson.Instructor,
                        lesson.level,
                        Array.isArray(lesson.topics) ? lesson.topics.join(' ') : lesson.topics
                    ];
                    return searchableValues
                        .map(value => value == null ? '' : String(value).toLowerCase())
                        .some(value => value.includes(searchTerm));
                });
            }

            // Filter: display only the selected subject
            if (this.selectedSubject !== 'all') {
                lessonsArray = lessonsArray.filter(lesson => lesson.subject === this.selectedSubject);
            }

            // Filter: display only the selected location
            if (this.selectedLocation !== 'all') {
                lessonsArray = lessonsArray.filter(lesson => lesson.location === this.selectedLocation);
            }

            // Filter: display only the selected instructor
            if (this.selectedInstructor !== 'all') {
                lessonsArray = lessonsArray.filter(lesson => {
                    let inst = lesson.instructor || lesson.Instructor;
                    return inst === this.selectedInstructor;
                });
            }

            // Filter: display only the selected instructor (by ID)
            if (this.selectedInstructorId !== 'all') {
                lessonsArray = lessonsArray.filter(lesson => lesson.instructorId === parseInt(this.selectedInstructorId));
            }

            // Sort the filtered list
            let attribute = this.sortAttribute;
            let order = this.sortOrder === 'desc' ? -1 : 1;

            return lessonsArray.sort((a, b) => {
                let aVal, bVal;

                if (attribute === 'spaces') {
                    aVal = a.space - this.cartCount(a.id);
                    bVal = b.space - this.cartCount(b.id);
                } else if (attribute === 'instructor') {
                    aVal = a.instructor || a.Instructor || '';
                    bVal = b.instructor || b.Instructor || '';
                } else {
                    aVal = a[attribute];
                    bVal = b[attribute];
                }

                // Alphabetic / string comparison (case-insensitive)
                if (typeof aVal === 'string' && typeof bVal === 'string') {
                    let result = aVal.localeCompare(bVal, undefined, { sensitivity: 'base' });
                    if (result !== 0) return result * order;
                } else {
                    // Numeric comparison (price, spaces, etc.)
                    if (aVal < bVal) return -1 * order;
                    if (aVal > bVal) return 1 * order;
                }

                // Secondary tie-breaker by title
                let aTitle = a.title || '';
                let bTitle = b.title || '';
                return aTitle.localeCompare(bTitle) * order;
            });
        }
    }
});