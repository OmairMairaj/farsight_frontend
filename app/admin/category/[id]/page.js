'use client';

import Image from 'next/image';
import { useRouter, useParams } from 'next/navigation';
import React, { useState, useEffect } from 'react';
import api from '@/utils/axiosInstance';
import { FaChevronCircleLeft, FaHome, FaTrash } from 'react-icons/fa';
import Nav from '../../components/Nav';
import { useAdminAuth } from '@/utils/checkAuth';
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

const CategoryPage = () => {
    useAdminAuth(); // ✅ Check if user is logged in

    const router = useRouter();
    const { id: categoryId } = useParams(); // ✅ Extract category ID from URL
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [products, setProducts] = useState();
    const [showEditModal, setShowEditModal] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [imagePreview, setImagePreview] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    // Picture the product had when the edit form opened. The page never deletes it:
    // the server removes it after a save that replaces it.
    const [editOriginalImage, setEditOriginalImage] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [adminPassword, setAdminPassword] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [isMobile, setIsMobile] = useState(false);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        const hasOpenModal = showAddModal || showEditModal || showDeleteModal;

        if (hasOpenModal) {
            document.body.style.overflow = "hidden"; // ✅ Prevent scrolling
        } else {
            document.body.style.overflow = "auto"; // ✅ Allow scrolling when modal is closed
        }

        return () => {
            document.body.style.overflow = "auto"; // Cleanup when component unmounts
        };
    }, [showAddModal, showEditModal, showDeleteModal]);

    const placeholderImage = "https://res.cloudinary.com/dtgniimdc/image/upload/v1738739887/categories/tww1osnw4knfvstndywz.png";

    const [newProduct, setNewProduct] = useState({
        model: '',
        type: '',
        deflection: '',
        quantity: 0,
        supplier: '',
        unit_cost: 0,
        comments: '',
        image_path: '',
    });

    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 640); // Adjust threshold as needed (e.g., 640px for Tailwind's 'sm')
        };

        handleResize(); // Initial check
        window.addEventListener("resize", handleResize);

        return () => window.removeEventListener("resize", handleResize);
    }, []);

    // ✅ Fetch all categories and preselect the category from URL
    useEffect(() => {
        api.get('/api/category')
            .then((response) => {
                setCategories(response.data);

                // ✅ Find the category from the URL and set as selected
                const foundCategory = response.data.find(cat => cat._id === categoryId);
                if (foundCategory) {
                    setSelectedCategory(foundCategory);
                    fetchProducts(foundCategory._id); // Fetch products for this category
                }
            })
            .catch(error => console.error('Error fetching categories:', error));
    }, [categoryId]); // Re-run when URL ID changes

    // ✅ Fetch products of selected category
    const fetchProducts = (categoryId) => {
        console.log(categoryId);
        api.get(`/api/product?category=${categoryId}`)
            .then(response => {
                setProducts(response.data);
                console.log("Products:", response.data);
            })
            .catch(error => console.error('Error fetching products:', error));
    };

    // ✅ Open Delete Confirmation Modal
    const handleDeleteClick = () => {
        setShowDeleteModal(true);
    };

    // ✅ Handle Category Deletion
    const handleConfirmDelete = async () => {
        setIsDeleting(true);
        setPasswordError(""); // Reset error message

        if (!adminPassword) {
            setPasswordError("Admin password is required!");
            setIsDeleting(false);
            return;
        }

        try {
            // ✅ Verify Admin Credentials
            const verifyRes = await api.put("/api/verify-admin", {
                password: adminPassword,
            });

            if (verifyRes.status !== 200) {
                setPasswordError("Incorrect admin credentials.");
                setIsDeleting(false);
                return;
            }

            // ✅ If admin verification is successful, delete the category
            await api.delete(`/api/category/${selectedCategory._id}`);

            // ✅ Remove deleted category from UI
            setCategories(prev => prev.filter(cat => cat._id !== selectedCategory._id));
            setSelectedCategory(null);
            setProducts([]);
            setShowDeleteModal(false);
            setAdminPassword("");
            router.push('/admin/category'); // ✅ Redirect to category list

        } catch (error) {
            console.error("Error verifying admin credentials or deleting category:", error);
            setPasswordError("Error verifying credentials.");
        } finally {
            setIsDeleting(false);
        }
    };

    // ✅ Calculate total cost of each product
    const calculateTotalCost = (product) => {
        return product.unit_cost && product.quantity ? product.unit_cost * product.quantity : 0;
    };

    // ✅ Calculate Grand Total of all products in the category
    const grandTotal = products?.reduce((sum, product) => sum + calculateTotalCost(product), 0);

    // ✅ Handle category change from dropdown
    const handleCategoryChange = (e) => {
        const selectedId = e.target.value;
        const newCategory = categories.find(cat => cat._id === selectedId);
        setSelectedCategory(newCategory);
        router.push(`/admin/category/${selectedId}`); // Change URL
    };

    // ✅ Handle Image Upload
    // Deletes a picture uploaded in this form but not saved yet. Saved pictures are left alone
    // (and the server refuses to delete a picture a saved record still uses).
    const deleteUnsavedImage = async (url, savedUrl = null) => {
        if (!url || url === savedUrl || url === placeholderImage || !isCloudinaryUrl(url)) return;
        const publicId = extractPublicId(url);
        if (!publicId) return;
        try {
            await api.delete(`/api/delete-image?public_id=${publicId}`);
        } catch (error) {
            console.error('Error deleting unsaved image:', error);
        }
    };

    const handleImageUpload = async (e, isEditing, usePlaceholder) => {
        setIsUploading(true);
        // Picture currently in the form (an unsaved upload, the placeholder or the saved one)
        const currentImage = isEditing ? editingProduct?.image_path : newProduct.image_path;
        const savedImage = isEditing ? editOriginalImage : null;

        if (usePlaceholder) {
            if (isEditing) {
                setEditingProduct(prev => ({ ...prev, image_path: placeholderImage }));
            } else {
                setNewProduct(prev => ({ ...prev, image_path: placeholderImage }));
            }
            setImagePreview(placeholderImage);
            await deleteUnsavedImage(currentImage, savedImage);
            setIsUploading(false);
            return;
        }

        const file = e.target.files[0];
        if (!file) {
            setIsUploading(false);
            return;
        }

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await api.post('/api/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (res.status === 201) {
                const newImageUrl = res.data.url;
                setImagePreview(newImageUrl);

                if (isEditing) {
                    setEditingProduct(prev => ({ ...prev, image_path: newImageUrl }));
                } else {
                    setNewProduct(prev => ({ ...prev, image_path: newImageUrl }));
                }
                // The new upload replaces an earlier unsaved one: remove that one
                await deleteUnsavedImage(currentImage, savedImage);
            } else {
                console.error('Upload failed:', res.data.message);
            }
        } catch (error) {
            console.error('Upload error:', error);
        } finally {
            setIsUploading(false);
        }
    };

    // Closing the add form without saving: nothing in it is saved, so delete its upload
    const handleCloseAddModal = async () => {
        const uploadedImage = newProduct.image_path;
        setShowAddModal(false);
        await deleteUnsavedImage(uploadedImage);
    };

    // Closing the edit form without saving: delete any unsaved upload, keep the saved picture
    const handleCloseEditModal = async () => {
        const currentImage = editingProduct?.image_path;
        setShowEditModal(false);
        await deleteUnsavedImage(currentImage, editOriginalImage);
    };

    const isCloudinaryUrl = (url) => {
        return url && url.includes("res.cloudinary.com");
    };

    // ✅ Function to extract Cloudinary public ID from the URL
    const extractPublicId = (url) => {
        if (!url) return null;
        const parts = url.split("/");
        const filename = parts.pop().split(".")[0]; // Extract filename without extension
        return filename;
    };

    // ✅ Handle Input Change
    const handleInputChange = (e, isEditing = false) => {
        const { name, value } = e.target;
        if (isEditing) {
            setEditingProduct(prev => ({
                ...prev, [name]: value
            }));
        } else {
            setNewProduct(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleEditInputChange = (e) => {
        const { name, value } = e.target;
        setEditingProduct((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    // const handleEditImageUpload = (e) => {
    //     const file = e.target.files[0];
    //     if (file) {
    //         const reader = new FileReader();
    //         reader.onloadend = () => {
    //             const base64String = reader.result;
    //             setEditingProduct((prev) => ({
    //                 ...prev,
    //                 image_path: base64String,
    //             }));
    //             setImagePreview(base64String);
    //         };
    //         reader.readAsDataURL(file);
    //     }
    // };

    // ✅ Handle Adding a New Product
    const handleAddProduct = () => {
        const validationErrors = validateProductForm(newProduct);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        api.post('/api/product', { ...newProduct, category_id: selectedCategory._id })
            .then((response) => {
                if (response.data.product) {
                    setProducts((prevProducts) => [...prevProducts, response.data.product]); // ✅ Append properly
                }
                setShowAddModal(false);
            })
            .catch(error => console.error('Error adding product:', error));
    };

    // ✅ Handle Add Click
    const handleAddClick = () => {
        setShowAddModal(true);
        setErrors({});
        setNewProduct({
            model: '',
            type: '',
            deflection: '',
            quantity: 0,
            supplier: '',
            unit_cost: 0,
            comments: '',
            image_path: '',
        });
        setImagePreview('');
        setIsUploading(false);
    };

    // ✅ Handle Editing a Product
    const handleEditClick = (product) => {
        setEditingProduct(product);
        setEditOriginalImage(product.image_path || null);
        setImagePreview(product.image_path || '/images/placeholder.png');
        setShowEditModal(true);
        setErrors({});
        setIsUploading(false);
    };

    const validateProductForm = (product) => {
        let validationErrors = {};

        if (!product.model.trim()) validationErrors.model = "Model is required.";
        if (!product.type.trim()) validationErrors.type = "Type is required.";

        return validationErrors;
    };

    const handleEditProduct = () => {
        const validationErrors = validateProductForm(editingProduct);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }
        api.put(`/api/product/${editingProduct._id}`, editingProduct)
            .then(() => {
                setProducts(prevProducts =>
                    prevProducts.map(prod =>
                        prod._id === editingProduct._id ? editingProduct : prod
                    )
                );
                setShowEditModal(false);
            })
            .catch(error => console.error('Error updating product:', error));
    };


    const handleDragEnd = async (result) => {
        if (!result.destination) return; // Ignore invalid moves

        const reorderedProducts = [...products];
        const [movedItem] = reorderedProducts.splice(result.source.index, 1);
        reorderedProducts.splice(result.destination.index, 0, movedItem);

        // ✅ Update the order property
        const updatedProducts = reorderedProducts.map((product, index) => ({
            ...product,
            order: index + 1, // Assign new order
        }));

        setProducts(updatedProducts); // Update UI immediately

        // ✅ Send updated order to backend
        try {
            await api.put('/api/product', { reorderedProducts: updatedProducts });
        } catch (error) {
            console.error("Error updating product order:", error);
        }
    };

    return (
        <div className='min-h-screen bg-white'>
            <Nav />

            {/* ✅ Page Container */}
            <div className="container mx-auto px-4 sm:px-6 md:px-8 pb-10 text-sm mt-4">
                <div className='flex items-center justify-between'>
                    <button onClick={() => router.push('/admin/category')} className='text-base sm:text-lg text-gray-600 flex gap-2 items-center mb-2'>
                        <FaChevronCircleLeft />Back
                    </button>
                    {isMobile && (
                        <div className="flex justify-end mb-2 text-xs">
                            <div className='flex items-center space-x-2'>
                                <div className='bg-gray-400 rounded-full p-1 flex items-center justify-center shadow shadow-black hover:bg-gray-500' onClick={() => router.push('/admin/category')}>
                                    <FaHome className='w-4 h-4 text-white' />
                                </div>
                                <button
                                    onClick={() => handleAddClick()}
                                    className="bg-brand p-2 rounded-lg text-white hover:bg-brand-hover"
                                >
                                    Add Product
                                </button>
                                <button
                                    onClick={handleDeleteClick}
                                    className="btn-danger p-2 ml-3 rounded-lg text-white flex items-center hover:bg-red-600"
                                >
                                    Del Category
                                </button>
                            </div>
                        </div>
                    )}
                </div>


                {/* ✅ Category Selection */}
                <div className='flex flex-col sm:flex-row sm:justify-between items-center mb-2'>
                    {/* ✅ Category Selection Dropdown */}
                    <div className="flex items-center justify-between sm:justify-start w-full sm:w-auto text-xs sm:text-sm">
                        <label className="text-gray-700 font-medium text-sm sm:text-base mr-2">Category:</label>
                        <select
                            className="border border-gray-300 px-4 py-1 text-black text-xs sm:text-sm sm:min-w-96 sm:max-w-96 rounded-md focus:outline-none w-[65vw] sm:w-60 truncate"
                            value={selectedCategory?._id || ''}
                            onChange={handleCategoryChange}
                        >
                            {categories.map(category => (
                                <option key={category._id} value={category._id}>
                                    {category.category_name}
                                </option>
                            ))}
                        </select>
                        {!isMobile && (
                            <button
                                onClick={handleDeleteClick}
                                className="btn-danger px-4 py-2 ml-3 rounded-lg text-white flex items-center hover:bg-red-600"
                            >
                                <span className='mr-2'><FaTrash /></span>Delete Category
                            </button>
                        )}
                    </div>
                    {!isMobile && (
                        <div className="flex justify-end text-xs sm:text-sm">
                            <div className='flex items-center space-x-2'>
                                <div className='bg-gray-400 rounded-full p-2 flex items-center justify-center shadow shadow-black hover:bg-gray-500' onClick={() => router.push('/admin/category')}>
                                    <FaHome className='w-5 h-5 text-white' />
                                </div>
                                <button
                                    onClick={() => handleAddClick()}
                                    className="bg-brand px-4 py-2 rounded-lg text-white hover:bg-brand-hover"
                                >
                                    Add New Product
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <h1 className="text-sm sm:text-base md:text-lg italic font-bold text-center bg-brand text-white py-0 mb-1 sm:py-2 rounded-lg">
                    {selectedCategory?.category_name || "Product Listing"}
                </h1>

                <div draggable="false" className={`table-container  overflow-auto rounded-lg ${isMobile ? 'max-h-[60vh]' : 'max-h-[70vh]'} ${isMobile && products?.length >= 7 ? 'border border-gray-300' : ""}`} onDragStart={(e) => e.preventDefault()}>
                    {isMobile ? (
                        // ✅ Non-Draggable Table for Mobile
                        <table draggable="false" className=" table-auto w-full text-left border-collapse border border-gray-300">
                            <thead draggable="false" className="bg-brand text-white sticky top-[-1px] text-xs sm:text-sm md:text-sm z-10">
                                <tr draggable="false">
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4 sticky left-[-1px] bg-brand">S#</th>
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4 sticky left-7 bg-brand">Product Image</th>
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4">Model</th>
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4">Qty</th>
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4">Unit Cost</th>
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4">Vendor</th>
                                    {/* <th className="border border-gray-300 py-2 px-2 sm:px-4">Type</th> */}
                                    {/* <th className="border border-gray-300 py-2 px-2 sm:px-4">Total Cost</th> */}
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4">Comments</th>
                                    <th className="border border-gray-300 py-2 px-2 sm:px-4 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody draggable="false" className="text-xs sm:text-sm md:text-sm">
                                {products && products.length > 0 ? (
                                    products.map((product, index) => (
                                        <tr draggable="false" key={product._id} className="hover:bg-gray-50 cursor-pointer" onClick={() => router.push(`/admin/product/${product._id}`)}>
                                            <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 sticky left-[-1px] bg-white overflow-hidden text-gray-700 text-center">{index + 1}</td>
                                            <td draggable="false" className=" bg-white border border-gray-300 py-1 px-2 sm:px-4 sticky-left text-center min-w-[60px] max-w-[60px]">
                                                <img
                                                    src={product.image_path || '/images/placeholder.png'}
                                                    alt={product.model}
                                                    loading="lazy"
                                                    draggable="false"
                                                    className="w-full h-12 object-contain"
                                                    onError={(e) => { e.target.onerror = null; e.target.src = '/images/placeholder.png'; }}
                                                />
                                            </td>
                                            <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4  text-gray-700 min-w-32 text-xs sm:text-sm md:text-sm">{product.model}</td>
                                            <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center font-bold">{product.quantity > 0 ? product.quantity.toLocaleString() : '-'}</td>
                                            <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center">{product.unit_cost > 0 ? product.unit_cost?.toLocaleString() : 0}</td>
                                            <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700">{product.supplier}</td>
                                            {/* <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 min-w-24 text-[10px] sm:text-sm md:text-sm">{product.type}</td> */}
                                            {/* <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center font-bold">{calculateTotalCost(product).toLocaleString()}</td> */}
                                            <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 text-brand-accent text-[10px] sm:text-sm min-w-40">{product.comments || '-'}</td>
                                            <td draggable="false" className="border border-gray-300 py-2 px-2 sm:px-4 text-center">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation(); // ✅ Prevent row click event from firing
                                                        handleEditClick(product);
                                                    }}
                                                    className="bg-brand text-white px-4 py-2 rounded-lg hover:bg-brand-hover"
                                                >
                                                    Edit
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td draggable="false" colSpan="10" className="text-center py-4 text-gray-500">
                                            No products found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            {/* {products && products.length > 0 && (
                                <tfoot className='sticky bottom-[-1px]'>
                                    <tr className="bg-gray-200 font-bold text-gray-600 text-xs sm:text-sm">
                                        <td colSpan='7' className="border border-gray-300 py-3 px-4 text-left">Total Cost (Rs)</td>
                                        <td className="border border-gray-300 py-3 px-4 text-center text-gray-800">
                                            {grandTotal.toLocaleString()}
                                        </td>
                                        <td colSpan="3" className="border border-gray-300 py-3 px-4"></td>
                                    </tr>
                                </tfoot>
                            )} */}
                        </table>
                    ) : (
                        // ✅ Draggable Table for Desktop
                        <DragDropContext onDragEnd={handleDragEnd}>
                            <Droppable droppableId="products">
                                {(provided) => (
                                    <table
                                        ref={provided.innerRef}
                                        {...provided.droppableProps}
                                        className="table-auto w-full text-left border-collapse border border-gray-300"
                                    >
                                        <thead className="bg-brand text-white sticky top-[-1px] text-xs sm:text-sm md:text-sm">
                                            <tr>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4">S#</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4">Product Image</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4">Model</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4">Type</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4">Qty</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4">Vendor</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4 text-center">Unit Cost</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4 text-center">Total Cost</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4 min-w-40">Comments</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4 min-w-60">Technical</th>
                                                <th className="border border-gray-300 py-2 px-2 sm:px-4 text-center">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {products ?
                                                products.length > 0 ? (
                                                    products.map((product, index) => {
                                                        return (
                                                            <Draggable
                                                                key={product._id}
                                                                draggableId={product._id}
                                                                index={index}
                                                            >
                                                                {(provided, snapshot) => (
                                                                    <tr
                                                                        ref={provided.innerRef}
                                                                        {...provided.draggableProps}
                                                                        {...provided.dragHandleProps}
                                                                        className={`hover:bg-gray-50 cursor-pointer transition-all duration-200 text-xs sm:text-sm md:text-sm
                                                                ${snapshot.isDragging ? "bg-gray-200 flex flex-1 w-full items-center" : ""}`}
                                                                        onClick={() => router.push(`/admin/product/${product._id}`)}
                                                                    >
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center">{index + 1}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-center flex items-center justify-center min-w-[70px]">
                                                                            <img
                                                                                src={product.image_path || '/images/placeholder.png'}
                                                                                alt={product.model}
                                                                                loading="lazy"
                                                                                className="w-20 h-20 rounded-md object-contain"
                                                                                onError={(e) => { e.target.onerror = null; e.target.src = '/images/placeholder.png'; }}
                                                                            />
                                                                        </td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 min-w-24 text-xs sm:text-sm md:text-sm">{product.model}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 min-w-24 text-[10px] sm:text-sm md:text-sm">{product.type}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center font-bold">{product.quantity > 0 ? product.quantity.toLocaleString() : '-'}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700">{product.supplier}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center">{product.unit_cost > 0 ? product.unit_cost?.toLocaleString() : 0}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center font-bold">{calculateTotalCost(product) > 0 ? calculateTotalCost(product).toLocaleString() : "-"}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-brand-accent font-semibold min-w-40">{product.comments || '-'}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-gray-700 text-center min-w-60">{product.deflection || '-'}</td>
                                                                        <td className="border border-gray-300 py-2 px-2 sm:px-4 text-center">
                                                                            <button
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation(); // ✅ Prevent row click event from firing
                                                                                    handleEditClick(product);
                                                                                }}
                                                                                className="bg-brand text-white px-4 py-2 rounded-lg hover:bg-brand-hover"
                                                                            >
                                                                                Edit
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                )}
                                                            </Draggable>
                                                        )
                                                    })
                                                ) : (
                                                    <tr>
                                                        <td colSpan="11" className="text-center py-4 text-gray-500">
                                                            No products available in this category.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    <tr>
                                                        <td colSpan="11" className="text-center py-4 text-gray-500">
                                                            Loading...
                                                        </td>
                                                    </tr>
                                                )}
                                        </tbody>
                                        {products && products.length > 0 && (
                                            <tfoot className='sticky bottom-[-1px]'>
                                                <tr className="bg-gray-200 font-bold text-gray-600">
                                                    <td colSpan='7' className="border border-gray-300 py-3 px-4 text-left text-base">Total Cost (Rs)</td>
                                                    <td className="border border-gray-300 py-3 px-4 text-center text-gray-800">
                                                        {grandTotal.toLocaleString()}
                                                    </td>
                                                    <td colSpan="3" className="border border-gray-300 py-3 px-4"></td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                )}
                            </Droppable>
                        </DragDropContext>
                    )}
                </div>
            </div>
            {showAddModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center px-4 sm:px-0">
                    <div className="bg-white p-4 sm:p-6 rounded-lg shadow-lg w-full max-w-lg sm:max-w-md relative text-gray-600 animate-fadeIn">
                        <h2 className="text-lg sm:text-xl font-bold mb-4 text-brand ">Add New Product</h2>
                        <button className="absolute top-2 right-2 text-gray-600 hover:text-gray-800 px-2" onClick={handleCloseAddModal}>X</button>

                        {errors.model && <p className="text-red-500 text-xs sm:text-sm">{errors.model}</p>}
                        <input type="text" name="model" required placeholder="Model" className="w-full mb-2 border p-2 text-sm sm:text-base" onChange={handleInputChange} value={newProduct.model} />

                        {errors.type && <p className="text-red-500 text-xs sm:text-sm">{errors.type}</p>}
                        <input type="text" name="type" required placeholder="Type" className="w-full mb-2 border p-2 text-sm sm:text-base" onChange={handleInputChange} value={newProduct.type} />

                        <input type="text" name="deflection" placeholder="Technical" className="w-full mb-2 border p-2 text-sm sm:text-base" onChange={handleInputChange} value={newProduct.deflection} />

                        {errors.supplier && <p className="text-red-500 text-xs sm:text-sm">{errors.supplier}</p>}
                        <input type="text" name="supplier" required placeholder="Vendor" className="w-full mb-2 border p-2 text-sm sm:text-base" onChange={handleInputChange} value={newProduct.supplier} />

                        <input type="number" name="unit_cost" placeholder="Unit Cost" className="w-full mb-2 text-gray-600 border p-2 text-sm sm:text-base" onChange={handleInputChange} value={newProduct.unit_cost || 0} />

                        <textarea name="comments" placeholder="Comments" className="w-full mb-2 border p-2 text-sm sm:text-base" onChange={handleInputChange} value={newProduct.comments}></textarea>

                        <div className="flex items-center space-x-2">
                            <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, false, false)} className="w-full sm:w-2/3 border p-2 text-sm sm:text-base" />
                            <button
                                onClick={() => handleImageUpload(null, false, true)}
                                className="bg-gray-300 px-3 py-2 rounded-lg text-xs sm:text-sm hover:bg-gray-400"
                                disabled={isUploading}
                            >
                                Use Placeholder
                            </button>
                        </div>
                        {imagePreview && <img src={imagePreview} className="w-20 h-20 sm:w-24 sm:h-24 rounded-md object-contain" onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = '/images/placeholder.png';
                        }} />}

                        <button onClick={handleAddProduct} disabled={isUploading}
                            className={`w-full bg-brand text-white px-4 py-2 mt-2 rounded-lg hover:bg-brand-hover text-sm sm:text-base ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                            {isUploading ? 'Uploading...' : 'Add Product'}
                        </button>
                    </div>
                </div>
            )}
            {/* ✅ Edit Product Modal */}
            {showEditModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center px-4 sm:px-0">
                    <div className="bg-white p-4 sm:p-6 rounded-lg shadow-lg w-full max-w-lg sm:max-w-md relative text-gray-600 animate-fadeIn">
                        <h2 className="text-lg sm:text-xl font-bold mb-4 text-brand">Edit Product</h2>
                        <button className="absolute top-2 right-2 text-gray-600 hover:text-gray-800 px-2" onClick={handleCloseEditModal}>X</button>

                        <label className="block text-xs sm:text-sm font-semibold">Model:</label>
                        {errors.model && <p className="text-red-500 text-xs sm:text-sm">{errors.model}</p>}
                        <input type="text" name="model" required placeholder="Model" className="w-full mb-2 border p-2 text-sm sm:text-base" onChange={(e) => handleEditInputChange(e)} value={editingProduct?.model || ''} />

                        <label className="block text-xs sm:text-sm font-semibold">Type:</label>
                        {errors.type && <p className="text-red-500 text-xs sm:text-sm">{errors.type}</p>}
                        <input type="text" name="type" required placeholder="Type" className="w-full mb-2 border p-2 text-sm sm:text-base" onChange={(e) => handleEditInputChange(e)} value={editingProduct?.type || ''} />

                        <label className="block text-xs sm:text-sm font-semibold">Technical:</label>
                        <input type="text" name="deflection" placeholder="Technical" className="w-full mb-2 border p-2 text-sm sm:text-base"
                            onChange={(e) => handleEditInputChange(e)} value={editingProduct?.deflection || ''} />

                        <label className="block text-xs sm:text-sm font-semibold">Vendor:</label>
                        {errors.supplier && <p className="text-red-500 text-xs sm:text-sm">{errors.supplier}</p>}
                        <input type="text" name="supplier" placeholder="Vendor" className="w-full mb-2 border p-2 text-sm sm:text-base"
                            onChange={(e) => handleEditInputChange(e)} value={editingProduct?.supplier || ''} />

                        <label className="block text-xs sm:text-sm font-semibold">Unit Cost:</label>
                        <input type="number" name="unit_cost" placeholder="Unit Cost" className="w-full mb-2 border p-2 text-sm sm:text-base"
                            onChange={(e) => handleEditInputChange(e)} value={editingProduct?.unit_cost || 0} />

                        <label className="block text-xs sm:text-sm font-semibold">Comments:</label>
                        <textarea name="comments" placeholder="Comments" className="w-full mb-2 border p-2 text-sm sm:text-base"
                            onChange={(e) => handleEditInputChange(e)} value={editingProduct?.comments || ''}></textarea>

                        <label className="block text-xs sm:text-sm font-semibold">Image:</label>
                        <div className="flex items-center space-x-2">
                            <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(e, true, false)}
                                disabled={isUploading} // ✅ Prevent selecting a new file while upload is in progress
                                className={`w-full sm:w-2/3 border p-2 text-sm sm:text-base ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                            />
                            <button
                                onClick={() => handleImageUpload(null, true, true)}
                                className="bg-gray-300 px-3 py-2 rounded-lg text-xs sm:text-sm hover:bg-gray-400"
                                disabled={isUploading}
                            >
                                Use Placeholder
                            </button>
                        </div>

                        {/* Show Image Preview */}
                        {imagePreview ? (
                            <img src={imagePreview} className="w-20 h-20 sm:w-24 sm:h-24 rounded-md object-contain" alt="Product preview" onError={(e) => {
                                e.target.onerror = null;
                                e.target.src = '/images/placeholder.png';
                            }} />
                        ) : (
                            <img src={editingProduct?.image_path || '/images/placeholder.png'} className="w-20 h-20 sm:w-24 sm:h-24 rounded-md object-contain" alt="Existing product image" onError={(e) => {
                                e.target.onerror = null;
                                e.target.src = '/images/placeholder.png';
                            }} />
                        )}

                        <button onClick={handleEditProduct}
                            disabled={isUploading}
                            className={`w-full bg-brand text-white px-4 py-2 mt-2 rounded-lg hover:bg-brand-hover text-sm sm:text-base ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                            {isUploading ? "Uploading..." : "Save Changes"}
                        </button>
                    </div>
                </div>
            )}
            {/* ✅ Delete Confirmation Modal */}
            {showDeleteModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center px-4 sm:px-0">
                    <div className="bg-white p-4 sm:p-6 rounded-lg shadow-lg w-full max-w-lg sm:max-w-md relative text-gray-600 text-center animate-fadeIn">
                        <h2 className="text-lg sm:text-xl font-bold mb-4 text-red-500">Confirm Delete?</h2>
                        <p className="text-gray-700 text-sm sm:text-base">
                            Are you sure you want to delete <b>{selectedCategory?.category_name}</b>?
                        </p>
                        <p className="text-gray-700 mt-2 text-sm sm:text-base">
                            This will also delete <b>{products?.length}</b> related products.
                        </p>

                        {/* ✅ Admin Password Input */}
                        <label className="block text-left text-gray-700 font-semibold mt-4 text-sm sm:text-base">
                            Admin Password:
                        </label>
                        <input
                            type="password"
                            placeholder="Enter admin password"
                            className="w-full mt-2 px-4 py-2 border border-gray-300 rounded text-sm sm:text-base"
                            value={adminPassword}
                            onChange={(e) => setAdminPassword(e.target.value)}
                        />

                        {/* ✅ Show Error Message */}
                        {passwordError && <p className="text-red-500 text-xs sm:text-sm mt-2">{passwordError}</p>}

                        {/* ✅ Delete & Cancel Buttons */}
                        <div className="mt-4 flex flex-col sm:flex-row justify-center gap-2 sm:gap-4">
                            <button
                                className={`btn-danger px-4 py-2 text-white rounded-lg text-sm sm:text-base ${isDeleting ? 'opacity-50 cursor-not-allowed' : ''}`}
                                onClick={handleConfirmDelete}
                                disabled={isDeleting}
                            >
                                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                            </button>

                            <button
                                className="bg-gray-400 px-4 py-2 text-white rounded-lg text-sm sm:text-base"
                                onClick={() => setShowDeleteModal(false)}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CategoryPage;
